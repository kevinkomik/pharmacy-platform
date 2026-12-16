from django.db import models
from django.db.models import F, Q
from django.urls import reverse


class Category(models.Model):
    """Категория препаратов: дерево из двух уровней (раздел → подраздел)."""

    name = models.CharField("Название", max_length=120)
    slug = models.SlugField("Адрес в URL", max_length=120, unique=True)
    parent = models.ForeignKey(
        "self",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="children",
        verbose_name="Родительский раздел",
    )

    class Meta:
        ordering = ["name"]
        verbose_name = "категория"
        verbose_name_plural = "категории"

    def __str__(self):
        return self.name


class Manufacturer(models.Model):
    name = models.CharField("Производитель", max_length=120, unique=True)
    country = models.CharField("Страна", max_length=60, blank=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "производитель"
        verbose_name_plural = "производители"

    def __str__(self):
        return self.name


class ProductQuerySet(models.QuerySet):
    def active(self):
        return self.filter(is_active=True)

    def on_sale(self):
        return self.filter(old_price__isnull=False, old_price__gt=F("price"))

    def search(self, text):
        """Поиск без учёта регистра по названию, действующему веществу и описанию."""
        return self.filter(
            Q(name__icontains=text)
            | Q(active_substance__icontains=text)
            | Q(description__icontains=text)
        )


class Product(models.Model):
    """Препарат. `prescription` — признак отпуска по рецепту: на нём держится правило домена."""

    class Form(models.TextChoices):
        TABLETS = "tablets", "Таблетки"
        CAPSULES = "capsules", "Капсулы"
        SOLUTION = "solution", "Раствор для инъекций"
        OINTMENT = "ointment", "Мазь"
        SPRAY = "spray", "Спрей"
        DROPS = "drops", "Капли"

    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="products",
        verbose_name="Категория",
    )
    manufacturer = models.ForeignKey(
        Manufacturer,
        on_delete=models.PROTECT,
        related_name="products",
        verbose_name="Производитель",
    )
    name = models.CharField("Название", max_length=200)
    slug = models.SlugField("Адрес в URL", max_length=200, unique=True)
    sku = models.CharField("Артикул", max_length=32, unique=True)
    active_substance = models.CharField("Действующее вещество", max_length=200)
    form = models.CharField("Лекарственная форма", max_length=20, choices=Form.choices)
    dosage = models.CharField("Дозировка", max_length=60, blank=True)
    price = models.DecimalField("Цена", max_digits=10, decimal_places=2)
    old_price = models.DecimalField(
        "Цена до скидки", max_digits=10, decimal_places=2, null=True, blank=True
    )
    stock = models.PositiveIntegerField("Остаток", default=0)
    prescription = models.BooleanField("Отпускается по рецепту", default=False)
    is_active = models.BooleanField("Показывать в каталоге", default=True)
    image = models.ImageField("Фото упаковки", upload_to="products/%Y/%m/", blank=True)
    description = models.TextField("Описание", blank=True)
    created_at = models.DateTimeField("Создан", auto_now_add=True)
    updated_at = models.DateTimeField("Изменён", auto_now=True)

    objects = ProductQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "препарат"
        verbose_name_plural = "препараты"
        indexes = [models.Index(fields=["name"], name="product_name_idx")]
        constraints = [
            models.CheckConstraint(condition=Q(price__gt=0), name="product_price_positive"),
            models.CheckConstraint(
                condition=Q(old_price__isnull=True) | Q(old_price__gt=F("price")),
                name="product_old_price_gt_price",
            ),
        ]

    def __str__(self):
        return f"{self.name}, {self.dosage}" if self.dosage else self.name

    def get_absolute_url(self):
        return reverse("catalog:product-detail", args=[self.slug])

    @property
    def in_stock(self) -> bool:
        return self.stock > 0

    @property
    def discount_percent(self) -> int:
        if not self.old_price:
            return 0
        return round((1 - self.price / self.old_price) * 100)

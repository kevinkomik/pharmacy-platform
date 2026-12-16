"""Наполняет базу демонстрационными данными: python manage.py seed_demo [--images].

Команда идемпотентна: повторный запуск не создаёт дублей.
"""

import io
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import transaction
from PIL import Image, ImageDraw

from accounts.permissions import STAFF_GROUP
from catalog.models import Category, Manufacturer, Product

User = get_user_model()

CATEGORIES = [
    ("Лекарства", "medicines", None),
    ("Обезболивающие", "painkillers", "medicines"),
    ("Противовирусные", "antiviral", "medicines"),
    ("Витамины и БАДы", "vitamins", None),
    ("Витамин C", "vitamin-c", "vitamins"),
    ("Медицинские изделия", "devices", None),
    ("Перевязочные материалы", "bandages", "devices"),
    ("Гигиена", "hygiene", None),
    ("Уход за кожей", "skin-care", "hygiene"),
    ("Детское питание", "baby-food", None),
]

MANUFACTURERS = [
    ("Озон", "Россия"),
    ("Фармстандарт", "Россия"),
    ("KRKA", "Словения"),
    ("Berlin-Chemie", "Германия"),
    ("Teva", "Израиль"),
    ("Борисовский завод", "Беларусь"),
]

# (артикул, категория, производитель, название, вещество, форма,
#  дозировка, цена, старая цена, остаток, по рецепту)
PRODUCTS = [
    (
        "APT-001",
        "painkillers",
        "Фармстандарт",
        "Парацетамол",
        "Парацетамол",
        "tablets",
        "500 мг №20",
        "89.00",
        "120.00",
        140,
        False,
    ),
    (
        "APT-002",
        "painkillers",
        "Озон",
        "Ибупрофен",
        "Ибупрофен",
        "tablets",
        "400 мг №20",
        "135.00",
        None,
        96,
        False,
    ),
    (
        "APT-003",
        "painkillers",
        "KRKA",
        "Кетопрофен",
        "Кетопрофен",
        "solution",
        "100 мг/2 мл №10",
        "310.00",
        None,
        24,
        True,
    ),
    (
        "APT-004",
        "painkillers",
        "Teva",
        "Анальгин",
        "Метамизол натрия",
        "tablets",
        "500 мг №10",
        "64.00",
        None,
        210,
        False,
    ),
    (
        "APT-005",
        "antiviral",
        "Озон",
        "Кагоцел",
        "Кагоцел",
        "tablets",
        "12 мг №10",
        "410.00",
        "480.00",
        58,
        False,
    ),
    (
        "APT-006",
        "antiviral",
        "Фармстандарт",
        "Арбидол",
        "Умифеновир",
        "capsules",
        "100 мг №10",
        "365.00",
        None,
        72,
        False,
    ),
    (
        "APT-007",
        "antiviral",
        "Борисовский завод",
        "Ацикловир",
        "Ацикловир",
        "tablets",
        "400 мг №20",
        "155.00",
        None,
        88,
        True,
    ),
    (
        "APT-008",
        "antiviral",
        "KRKA",
        "Осельтамивир",
        "Осельтамивир",
        "capsules",
        "75 мг №10",
        "1240.00",
        "1490.00",
        16,
        True,
    ),
    (
        "APT-009",
        "vitamin-c",
        "Озон",
        "Аскорбиновая кислота",
        "Аскорбиновая кислота",
        "tablets",
        "50 мг №200",
        "78.00",
        None,
        300,
        False,
    ),
    (
        "APT-010",
        "vitamin-c",
        "Фармстандарт",
        "Асвит",
        "Аскорбиновая кислота",
        "tablets",
        "100 мг №60",
        "112.00",
        None,
        145,
        False,
    ),
    (
        "APT-011",
        "vitamin-c",
        "Berlin-Chemie",
        "Витамин C шипучий",
        "Аскорбиновая кислота",
        "tablets",
        "1000 мг №20",
        "295.00",
        "350.00",
        64,
        False,
    ),
    (
        "APT-012",
        "vitamins",
        "Озон",
        "Компливит",
        "Поливитамины",
        "tablets",
        "№60",
        "320.00",
        None,
        90,
        False,
    ),
    (
        "APT-013",
        "vitamins",
        "KRKA",
        "Магне B6",
        "Магния лактат",
        "tablets",
        "№50",
        "540.00",
        "620.00",
        42,
        False,
    ),
    (
        "APT-014",
        "vitamins",
        "Борисовский завод",
        "Алфавит",
        "Поливитамины",
        "tablets",
        "№60",
        "390.00",
        None,
        55,
        False,
    ),
    (
        "APT-015",
        "vitamins",
        "Teva",
        "Кальций Д3",
        "Кальция карбонат",
        "tablets",
        "№60",
        "430.00",
        None,
        48,
        False,
    ),
    (
        "APT-016",
        "bandages",
        "Озон",
        "Бинт стерильный",
        "—",
        "ointment",
        "5 м × 10 см",
        "49.00",
        None,
        400,
        False,
    ),
    (
        "APT-017",
        "bandages",
        "Озон",
        "Пластырь бактерицидный",
        "—",
        "ointment",
        "№20",
        "95.00",
        "130.00",
        260,
        False,
    ),
    (
        "APT-018",
        "bandages",
        "Фармстандарт",
        "Вата хирургическая",
        "—",
        "ointment",
        "100 г",
        "72.00",
        None,
        180,
        False,
    ),
    (
        "APT-019",
        "devices",
        "Teva",
        "Тонометр автоматический",
        "—",
        "ointment",
        "на плечо",
        "2450.00",
        "2890.00",
        12,
        False,
    ),
    (
        "APT-020",
        "devices",
        "Teva",
        "Термометр электронный",
        "—",
        "ointment",
        "—",
        "390.00",
        None,
        74,
        False,
    ),
    (
        "APT-021",
        "devices",
        "Озон",
        "Маска медицинская",
        "—",
        "ointment",
        "№50",
        "260.00",
        None,
        320,
        False,
    ),
    (
        "APT-022",
        "skin-care",
        "Berlin-Chemie",
        "Крем с пантенолом",
        "Декспантенол",
        "ointment",
        "5 % 50 г",
        "340.00",
        "410.00",
        66,
        False,
    ),
    (
        "APT-023",
        "skin-care",
        "Озон",
        "Салициловая мазь",
        "Салициловая кислота",
        "ointment",
        "2 % 25 г",
        "58.00",
        None,
        155,
        False,
    ),
    (
        "APT-024",
        "hygiene",
        "Озон",
        "Антисептик для рук",
        "Изопропиловый спирт",
        "solution",
        "100 мл",
        "145.00",
        "190.00",
        240,
        False,
    ),
    (
        "APT-025",
        "baby-food",
        "Фармстандарт",
        "Детская смесь",
        "—",
        "ointment",
        "400 г",
        "890.00",
        None,
        38,
        False,
    ),
    (
        "APT-026",
        "baby-food",
        "KRKA",
        "Витамин D3 для детей",
        "Колекальциферол",
        "drops",
        "10 мл",
        "310.00",
        "370.00",
        52,
        False,
    ),
]

COLORS = {
    "medicines": "#4c6ef5",
    "painkillers": "#f76707",
    "antiviral": "#12b886",
    "vitamins": "#f59f00",
    "vitamin-c": "#fab005",
    "devices": "#7950f2",
    "bandages": "#868e96",
    "hygiene": "#15aabf",
    "skin-care": "#e64980",
    "baby-food": "#40c057",
}

DEMO_USERS = [
    ("buyer", "buyer12345", "buyer@example.com", "Анна", False),
    ("staff", "staff12345", "staff@example.com", "Пётр", True),
]


def make_image(sku, color):
    """Pillow рисует картинку упаковки с артикулом — так же, как в лабораторной №5."""
    image = Image.new("RGB", (400, 300), color)
    draw = ImageDraw.Draw(image)
    draw.rectangle([10, 10, 390, 290], outline="white", width=4)
    draw.text((30, 130), sku, fill="white")
    draw.text((30, 160), "АПТЕКА", fill="white")
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return ContentFile(buffer.getvalue(), name=f"{sku.lower()}.png")


class Command(BaseCommand):
    help = "Наполняет базу демонстрационными данными (идемпотентно)"

    def add_arguments(self, parser):
        parser.add_argument("--images", action="store_true", help="Нарисовать картинки упаковок")

    @transaction.atomic
    def handle(self, *args, **options):
        categories = {}
        for slug, name, parent_slug in [(c[1], c[0], c[2]) for c in CATEGORIES]:
            categories[slug], _ = Category.objects.update_or_create(
                slug=slug,
                defaults={"name": name, "parent": categories.get(parent_slug)},
            )

        manufacturers = {}
        for name, country in MANUFACTURERS:
            manufacturers[name], _ = Manufacturer.objects.update_or_create(
                name=name, defaults={"country": country}
            )

        created = 0
        for (
            sku,
            category_slug,
            manufacturer_name,
            name,
            substance,
            form,
            dosage,
            price,
            old_price,
            stock,
            prescription,
        ) in PRODUCTS:
            product, was_created = Product.objects.update_or_create(
                sku=sku,
                defaults={
                    "category": categories[category_slug],
                    "manufacturer": manufacturers[manufacturer_name],
                    "name": name,
                    "slug": sku.lower(),
                    "active_substance": substance,
                    "form": form,
                    "dosage": dosage,
                    "price": Decimal(price),
                    "old_price": Decimal(old_price) if old_price else None,
                    "stock": stock,
                    "prescription": prescription,
                    "is_active": True,
                    "description": (
                        f"{name}, {dosage}. Действующее вещество: {substance}. "
                        f"Производитель: {manufacturer_name}."
                    ),
                },
            )
            created += was_created
            if options["images"] and not product.image:
                product.image.save(f"{sku.lower()}.png", make_image(sku, COLORS[category_slug]))

        group, _ = Group.objects.get_or_create(name=STAFF_GROUP)
        # Права группы: по ним работает и IsStaff, и поле allowed_transitions в заказе
        group.permissions.set(
            Permission.objects.filter(
                codename__in=[
                    "view_order",
                    "change_order",
                    "add_product",
                    "change_product",
                    "view_product",
                    "view_category",
                    "view_manufacturer",
                ]
            )
        )
        for username, password, email, first_name, is_staff in DEMO_USERS:
            user, _ = User.objects.get_or_create(username=username)
            user.set_password(password)
            user.email = email
            user.first_name = first_name
            user.is_staff = is_staff
            user.save()
            if is_staff:
                user.groups.add(group)

        self.stdout.write(
            self.style.SUCCESS(
                f"Категорий: {Category.objects.count()}, "
                f"производителей: {Manufacturer.objects.count()}, "
                f"препаратов: {Product.objects.count()} (новых {created}), "
                f"пользователей: {User.objects.count()}"
            )
        )

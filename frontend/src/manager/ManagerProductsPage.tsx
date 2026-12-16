import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import type { Product } from '../api/client'
import { createProduct, updateProduct } from '../api/managerProducts'
import { categoriesQuery, managerProductsQuery, manufacturersQuery } from '../api/queries'
import Pagination from '../components/Pagination'
import { formOptions } from '../lib/catalogParams'
import { formatPrice } from '../lib/format'
import { applyServerErrors } from '../lib/serverErrors'
import { useDebouncedParam } from '../lib/useDebouncedParam'
import {
  emptyProductValues,
  productFields,
  productFormData,
  productSchema,
  productToFormValues,
  type ProductFormValues,
} from './productSchema'

/**
 * Форма создания и правки препарата. Фото уходит тем же multipart-запросом,
 * а предпросмотр строится из локального объекта файла — без загрузки на сервер.
 */
function ProductForm({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const { data: categories } = useQuery(categoriesQuery())
  const { data: manufacturers } = useQuery(manufacturersQuery())
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const previewRef = useRef<string | null>(null)

  // Ссылку на файл создаём в обработчике выбора, а не в эффекте: так нет лишнего
  // рендера, а старая ссылка освобождается сразу
  function selectImage(next: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = next ? URL.createObjectURL(next) : null
    setImage(next)
    setPreview(previewRef.current)
  }

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    [],
  )

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product ? productToFormValues(product) : emptyProductValues(),
  })

  const save = useMutation({
    mutationFn: (values: ProductFormValues) => {
      const form = productFormData(values, image)
      return product ? updateProduct(product.slug, form) : createProduct(form)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['manager', 'products'] })
      // витрина и карточка препарата тоже устарели
      void queryClient.invalidateQueries({ queryKey: ['products'] })
      onClose()
    },
    onError: (error) => applyServerErrors(error, setError, productFields),
  })

  return (
    <form
      className="details form"
      onSubmit={handleSubmit((values) => save.mutate(values))}
      noValidate
    >
      <h2>{product ? `Правка: ${product.name}` : 'Новый препарат'}</h2>

      <div className="form-grid">
        <label>
          Название
          <input {...register('name')} />
        </label>
        <label>
          Артикул
          <input {...register('sku')} />
        </label>
        <label>
          Адрес в URL
          <input placeholder="apt-027" {...register('slug')} />
        </label>
        <label>
          Категория
          <select {...register('category')}>
            <option value="">— выберите —</option>
            {(categories ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Производитель
          <select {...register('manufacturer')}>
            <option value="">— выберите —</option>
            {(manufacturers ?? []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Лекарственная форма
          <select {...register('form')}>
            {formOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Действующее вещество
          <input {...register('active_substance')} />
        </label>
        <label>
          Дозировка
          <input placeholder="500 мг №20" {...register('dosage')} />
        </label>
        <label>
          Цена, ₽
          <input inputMode="decimal" {...register('price')} />
        </label>
        <label>
          Цена до скидки, ₽
          <input inputMode="decimal" {...register('old_price')} />
        </label>
        <label>
          Остаток, шт.
          <input inputMode="numeric" {...register('stock')} />
        </label>
        <label className="inline checkbox">
          <input type="checkbox" {...register('prescription')} />
          Отпускается по рецепту
        </label>
      </div>

      {errors.name && <p className="error">{errors.name.message}</p>}
      {errors.sku && <p className="error">{errors.sku.message}</p>}
      {errors.slug && <p className="error">{errors.slug.message}</p>}
      {errors.category && <p className="error">{errors.category.message}</p>}
      {errors.manufacturer && <p className="error">{errors.manufacturer.message}</p>}
      {errors.active_substance && <p className="error">{errors.active_substance.message}</p>}
      {errors.dosage && <p className="error">{errors.dosage.message}</p>}
      {errors.price && <p className="error">{errors.price.message}</p>}
      {errors.old_price && <p className="error">{errors.old_price.message}</p>}
      {errors.stock && <p className="error">{errors.stock.message}</p>}

      <label>
        Описание
        <textarea rows={3} {...register('description')} />
      </label>
      {errors.description && <p className="error">{errors.description.message}</p>}

      <label>
        Фото упаковки
        <input
          type="file"
          accept="image/*"
          onChange={(event) => selectImage(event.target.files?.[0] ?? null)}
        />
      </label>
      <div className="preview">
        {(preview ?? product?.image) && (
          <img src={preview ?? product?.image ?? ''} alt="Предпросмотр упаковки" />
        )}
        {image && <span className="muted small">{image.name}</span>}
      </div>

      {errors.root && (
        <p className="error" role="alert">
          {errors.root.message}
        </p>
      )}

      <div className="actions">
        <button type="submit" disabled={save.isPending}>
          {save.isPending ? 'Сохраняем…' : product ? 'Сохранить' : 'Создать препарат'}
        </button>
        <button type="button" className="secondary" onClick={onClose}>
          Закрыть форму
        </button>
      </div>
    </form>
  )
}

export default function ManagerProductsPage() {
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useDebouncedParam('search')
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  // В запрос идёт значение из адреса, а не из поля: задержка уже отработала
  const searchParam = searchParams.get('search') ?? ''
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    managerProductsQuery({ search: searchParam || undefined, page }),
  )

  // null — форма создания, препарат — правка, undefined — форма закрыта
  const [editing, setEditing] = useState<Product | null | undefined>(undefined)

  return (
    <section className="workplace-page">
      <h1>Каталог препаратов</h1>

      <div className="toolbar">
        <label className="filter">
          Поиск{' '}
          <input
            type="search"
            placeholder="Название, артикул, вещество"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <button type="button" onClick={() => setEditing(null)}>
          Добавить препарат
        </button>
      </div>

      {isPending ? (
        <p className="muted">Загрузка…</p>
      ) : isError ? (
        <div className="load-error" role="alert">
          <p>Не удалось загрузить каталог: {error.message}</p>
          <button type="button" onClick={() => void refetch()}>
            Повторить
          </button>
        </div>
      ) : data.results.length === 0 ? (
        <p className="muted">Препаратов не найдено.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className={isPlaceholderData ? 'table stale' : 'table'}>
              <thead>
                <tr>
                  <th>Название</th>
                  <th>Артикул</th>
                  <th>Форма</th>
                  <th>Рецепт</th>
                  <th>Цена</th>
                  <th>Остаток</th>
                  <th>Фото</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.results.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.sku}</td>
                    <td>{product.form_display}</td>
                    <td>{product.prescription ? 'Да' : 'Нет'}</td>
                    <td>{formatPrice(product.price)}</td>
                    <td>{product.stock ?? 0}</td>
                    <td>{product.image ? 'Есть' : '—'}</td>
                    <td>
                      <button type="button" className="secondary" onClick={() => setEditing(product)}>
                        Изменить
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination count={data.count} basePath="/manager/products" />
        </>
      )}

      {editing !== undefined && (
        <ProductForm product={editing} onClose={() => setEditing(undefined)} />
      )}
    </section>
  )
}

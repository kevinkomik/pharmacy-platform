import { useSuspenseQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { productQuery } from '../api/queries'
import AddToCartButton from '../components/AddToCartButton'
import Breadcrumbs from '../components/Breadcrumbs'
import { formatPrice } from '../lib/format'

export default function ProductPage() {
  const { slug } = useParams() as { slug: string }
  // Данные уже в кэше: их догрузил загрузчик маршрута
  const { data: product } = useSuspenseQuery(productQuery(slug))

  return (
    <article className="details">
      <Breadcrumbs category={product.category} />
      <h1>{product.name}</h1>
      <img className="product-image" src={product.image ?? '/no-image.svg'} alt={product.name} />

      <p className="badges">
        {product.prescription && <span className="badge warning">По рецепту</span>}
        {product.discount_percent > 0 && <span className="badge">−{product.discount_percent}%</span>}
      </p>

      <p className="price">
        {formatPrice(product.price)}
        {product.old_price && <s className="old-price">{formatPrice(product.old_price)}</s>}
      </p>
      <p className={product.in_stock ? 'muted' : 'error'}>
        {product.in_stock ? `В наличии: ${product.stock} шт.` : 'Нет в наличии'}
      </p>
      {product.prescription && (
        <p className="notice">
          Отпускается по рецепту: не больше двух упаковок в одни руки. При оформлении понадобится
          номер рецепта.
        </p>
      )}

      <AddToCartButton product={product} />

      <dl className="props">
        <dt>Артикул</dt>
        <dd>{product.sku}</dd>
        <dt>Лекарственная форма</dt>
        <dd>
          {product.form_display}
          {product.dosage ? `, ${product.dosage}` : ''}
        </dd>
        <dt>Действующее вещество</dt>
        <dd>{product.active_substance}</dd>
        <dt>Производитель</dt>
        <dd>
          {product.manufacturer.name}
          {product.manufacturer.country ? ` (${product.manufacturer.country})` : ''}
        </dd>
      </dl>

      {product.description && <p>{product.description}</p>}
    </article>
  )
}

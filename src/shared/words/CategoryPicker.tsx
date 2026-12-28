import { Icon } from '../Icon'
import { categories } from './cards'
import type { CategoryId } from './cards'

export function CategoryPicker(props: {
  selected: CategoryId[]
  onChange: (selected: CategoryId[]) => void
}) {
  const { selected, onChange } = props
  return (
    <>
      <fieldset>
        <legend>Categorias</legend>
        <div className="categories">
          {categories.map(({ id, name }) => (
            <label key={id} className="option">
              <input
                type="checkbox"
                checked={selected.includes(id)}
                onChange={(e) =>
                  onChange(e.target.checked ? [...selected, id] : selected.filter((c) => c !== id))
                }
              />
              <span>
                {name}
                <Icon name="check" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {selected.length === 0 && <p role="alert">Escolha pelo menos uma categoria.</p>}
    </>
  )
}

import { Icon } from './Icon'

export function CategoryPicker<Id extends string>(props: {
  categories: readonly { id: Id; name: string }[]
  selected: Id[]
  onChange: (selected: Id[]) => void
}) {
  const { categories, selected, onChange } = props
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

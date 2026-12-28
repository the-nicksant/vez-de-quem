const paths = {
  check: 'M4 13l6 6L21 6',
  skip: 'M4 5l8 7-8 7M13 5l8 7-8 7',
  cross: 'M5 5l14 14M19 5L5 19',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

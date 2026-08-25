/**
 * Controlled search input for filtering tasks.
 *
 * @param {{ value: string, onChange: (value: string) => void }} props
 */
export function SearchBar({ value, onChange }) {
  return (
    <input
      type="search"
      className="search-bar input"
      placeholder="Search tasks..."
      aria-label="Search tasks"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

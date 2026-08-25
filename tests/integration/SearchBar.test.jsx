import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { SearchBar } from '../../src/components/SearchBar.jsx'

/**
 * Wrapper that manages controlled state for SearchBar.
 */
function ControlledSearchBar() {
  const [value, setValue] = useState('')
  return <SearchBar value={value} onChange={setValue} />
}

describe('SearchBar', () => {
  it('calls onChange when the user types', async () => {
    const user = userEvent.setup()
    const handleChange = vi.fn()

    render(<SearchBar value="" onChange={handleChange} />)

    const input = screen.getByRole('searchbox', { name: /search tasks/i })
    await user.type(input, 'hello')

    expect(handleChange).toHaveBeenCalledTimes(5)
    /* Each keystroke fires onChange with the new character because the
       controlled value stays "" (the mock does not update state). */
    expect(handleChange).toHaveBeenCalledWith('o')
  })

  it('reflects the controlled value back in the input', () => {
    render(<SearchBar value="existing query" onChange={() => {}} />)

    const input = screen.getByRole('searchbox', { name: /search tasks/i })
    expect(input).toHaveValue('existing query')
  })

  it('has the correct placeholder and CSS classes', () => {
    render(<SearchBar value="" onChange={() => {}} />)

    const input = screen.getByPlaceholderText('Search tasks...')
    expect(input).toHaveClass('search-bar', 'input')
    expect(input).toHaveAttribute('type', 'search')
  })

  it('updates displayed value when state changes', async () => {
    const user = userEvent.setup()
    render(<ControlledSearchBar />)

    const input = screen.getByRole('searchbox', { name: /search tasks/i })
    expect(input).toHaveValue('')

    await user.type(input, 'test')
    expect(input).toHaveValue('test')

    await user.clear(input)
    expect(input).toHaveValue('')
  })
})

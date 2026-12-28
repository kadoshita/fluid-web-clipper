import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

describe('App', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    }) as unknown as typeof fetch;
  });

  it('renders the clip form', async () => {
    render(<App />);

    expect(await screen.findByPlaceholderText('Title')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('URL')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Category')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Description')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Comment')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('tag')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument();
  });

  it('sorts category suggestions without changing the domain default', async () => {
    vi.mocked(chrome.scripting.executeScript).mockImplementationOnce((_options, callback) => {
      callback([{ documentId: 'doc', frameId: 0, result: { title: 'Example', url: 'https://example.com/' } }]);
    });
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(['Travel', 'Art', 'Books']));

    render(<App />);

    const category = screen.getByPlaceholderText<HTMLInputElement>('Category');
    await waitFor(() => expect(category).toHaveValue('Travel'));
    expect(Array.from(category.list!.options, (option) => option.value)).toEqual(['Art', 'Books', 'Travel']);
  });
});

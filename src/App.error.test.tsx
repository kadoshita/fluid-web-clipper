import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';

async function renderAndFillForm() {
  render(<App />);
  await screen.findByPlaceholderText('Title');
  // Let the mocked chrome.storage/chrome.scripting callbacks from the mount effects settle.
  await act(async () => {
    await Promise.resolve();
  });

  fireEvent.change(screen.getByPlaceholderText('Title'), { target: { value: 'My Title' } });
  fireEvent.change(screen.getByPlaceholderText('URL'), { target: { value: 'https://example.com/article' } });
  fireEvent.change(screen.getByPlaceholderText('Category'), { target: { value: 'tech' } });
  fireEvent.change(screen.getByPlaceholderText('Description'), { target: { value: 'desc here' } });
  fireEvent.change(screen.getByPlaceholderText('Comment'), { target: { value: 'a comment' } });
  fireEvent.change(screen.getByPlaceholderText('tag'), { target: { value: 'tag1\ntag2' } });

  return screen.getByRole('button', { name: 'Submit' });
}

describe('App submission error handling', () => {
  beforeEach(() => {
    vi.spyOn(window, 'close').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows an error alert and keeps the popup open when the API rejects the clip', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 500, statusText: 'Internal Server Error' });
    global.fetch = fetchMock as unknown as typeof fetch;

    const submit = await renderAndFillForm();
    fireEvent.click(submit);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Failed to save the clip (HTTP 500 Internal Server Error).');
    expect(window.close).not.toHaveBeenCalled();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/post');
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ',
      },
    });
  });

  it('shows an error alert when the request fails with a network error', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    global.fetch = fetchMock as unknown as typeof fetch;

    const submit = await renderAndFillForm();
    fireEvent.click(submit);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Failed to save the clip: Failed to fetch');
    expect(window.close).not.toHaveBeenCalled();
  });

  it('shows a fallback message when the rejection is not an Error instance', async () => {
    const fetchMock = vi.fn().mockRejectedValue('unexpected');
    global.fetch = fetchMock as unknown as typeof fetch;

    const submit = await renderAndFillForm();
    fireEvent.click(submit);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Failed to save the clip: Unexpected error');
    expect(window.close).not.toHaveBeenCalled();
  });

  it('closes the popup without showing an error when the clip is saved', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: 'OK' });
    global.fetch = fetchMock as unknown as typeof fetch;

    const submit = await renderAndFillForm();
    fireEvent.click(submit);

    await waitFor(() => expect(window.close).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('clears the previous error when the user retries the submission', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce({ ok: true, status: 200, statusText: 'OK' });
    global.fetch = fetchMock as unknown as typeof fetch;

    const submit = await renderAndFillForm();
    fireEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to save the clip: Failed to fetch');
    expect(window.close).not.toHaveBeenCalled();

    fireEvent.click(submit);

    await waitFor(() => expect(window.close).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

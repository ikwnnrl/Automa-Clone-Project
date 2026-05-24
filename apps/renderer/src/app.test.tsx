import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './app.js';

function renderWithProviders(): ReturnType<typeof render> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
}

describe('App', () => {
  it('renders the smoke-test heading', () => {
    renderWithProviders();
    expect(screen.getByRole('heading', { name: /automation/i })).toBeInTheDocument();
  });

  it('shows the Ping button', () => {
    renderWithProviders();
    expect(screen.getByRole('button', { name: /ping/i })).toBeInTheDocument();
  });
});

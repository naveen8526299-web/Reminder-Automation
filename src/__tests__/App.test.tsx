import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { store } from '../services/dataService';

describe('College Machi App integration flows (DEMO mode)', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.pushState({}, '', '/');
    store.resetDemoData();
  });

  it('signs into DEMO mode, renders Today urgency board, switches themes, and deletes data', async () => {
    await store.signOutUser();
    render(<App />);

    expect(screen.getByText('College Machi')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Launch DEMO/i }));

    // Danger alarm opens for the seeded <=2h task — click "Doing It Now"
    const doingBtn = await screen.findByRole('button', { name: /Doing It Now/i });
    fireEvent.click(doingBtn);

    // Check DEMO badge & Today heading
    expect(screen.getByText(/DEMO · Sample Data/i)).toBeInTheDocument();
    expect(screen.getByText(/Today · Ranked by Urgency/i)).toBeInTheDocument();

    // Navigate to Settings, toggle Dark Theme, and test Delete My Data confirmation
    fireEvent.click(screen.getByRole('button', { name: /Settings/i }));
    fireEvent.click(screen.getByRole('button', { name: /Dark Theme/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: /Delete My Data/i }));
    fireEvent.click(screen.getByRole('button', { name: /Yes, Delete Everything/i }));

    // Returns to Auth screen after data deletion
    expect(await screen.findByRole('button', { name: /Launch DEMO/i })).toBeInTheDocument();
  });

  it('renders custom 404 page on unknown path and recovers to Today', () => {
    window.history.pushState({}, '', '/unknown-corridor');
    render(<App />);
    expect(screen.getByText(/Page not found, Machi!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Back to Today/i }));
    expect(window.location.pathname).toBe('/');
  });
});

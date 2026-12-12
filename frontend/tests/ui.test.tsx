import { fireEvent, render, screen } from '@testing-library/react';
import { Button, Card, Loader, Modal } from '../src/components/ui/ui';

describe('UI foundation', () => {
  it('renders a card and a loading button', () => {
    render(
      <Card>
        <Button loading>Save</Button>
      </Card>,
    );

    expect(screen.getByRole('button', { name: /Save/ })).toBeDisabled();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });

  it('renders a loader and closes a modal with Escape', () => {
    const onClose = jest.fn();
    render(
      <>
        <Loader />
        <Modal open title="Confirm" onClose={onClose}>
          Modal content
        </Modal>
      </>,
    );

    expect(screen.getByRole('dialog')).toHaveTextContent('Modal content');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

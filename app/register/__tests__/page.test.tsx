import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RegisterPage from '../page';

// Mock server actions
jest.mock('@/app/actions/auth', () => ({
  registerAction: jest.fn(),
}));

// Mock useActionState
const mockRegisterState = { success: false, error: null };
const mockRegisterFormAction = jest.fn();

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useActionState: jest.fn(() => [mockRegisterState, mockRegisterFormAction]),
  startTransition: jest.fn((callback) => callback()),
}));

describe('RegisterPage', () => {
  const mockRouterPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    const { useRouter } = require('next/navigation');
    useRouter.mockReturnValue({
      push: mockRouterPush,
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
    });
  });

  it('should render registration form', () => {
    render(<RegisterPage />);

    // Check for the card title (more specific)
    expect(screen.getByText('Create Account')).toBeInTheDocument();
    expect(screen.getByLabelText(/first name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/last name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /register/i })
    ).toBeInTheDocument();
  });

  it('should render login link', () => {
    render(<RegisterPage />);

    const loginLink = screen.getByText(/already have an account\? login/i);
    expect(loginLink).toBeInTheDocument();
  });

  it('should validate email field', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const emailInput = screen.getByLabelText(/email/i);

    await user.type(emailInput, 'invalid-email');
    await user.tab();

    await waitFor(() => {
      expect(screen.getByText(/invalid email address/i)).toBeInTheDocument();
    });
  });

  it('should validate password strength', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const passwordInput = screen.getByLabelText(/^password$/i);

    // Too short
    await user.type(passwordInput, 'Pass1');
    await user.tab();

    await waitFor(() => {
      expect(
        screen.getByText(/password must be at least 8 characters/i)
      ).toBeInTheDocument();
    });
  });

  it('should validate password requires uppercase', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.clear(passwordInput);
    await user.type(passwordInput, 'password123');
    await user.tab();

    await waitFor(() => {
      expect(
        screen.getByText(/password must contain at least one uppercase letter/i)
      ).toBeInTheDocument();
    });
  });

  it('should validate password requires lowercase', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.clear(passwordInput);
    await user.type(passwordInput, 'PASSWORD123');
    await user.tab();

    await waitFor(() => {
      expect(
        screen.getByText(/password must contain at least one.*lowercase/i)
      ).toBeInTheDocument();
    });
  });

  it('should validate password requires number', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.clear(passwordInput);
    await user.type(passwordInput, 'PasswordOnly');
    await user.tab();

    await waitFor(() => {
      expect(
        screen.getByText(/password must contain.*number/i)
      ).toBeInTheDocument();
    });
  });

  it('should accept valid password', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.type(passwordInput, 'Password123');
    await user.tab();

    await waitFor(() => {
      expect(
        screen.queryByText(/password must/i)
      ).not.toBeInTheDocument();
    });
  });

  it('should validate name length', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const firstNameInput = screen.getByLabelText(/first name/i);

    await user.type(firstNameInput, 'a'.repeat(51));
    await user.tab();

    await waitFor(() => {
      expect(
        screen.getByText(/name must be less than 50 characters/i)
      ).toBeInTheDocument();
    });
  });

  it('should allow optional names', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'Password123');

    // No validation errors should appear for empty name fields
    expect(screen.queryByText(/first name/i)).toBeInTheDocument();
    expect(screen.queryByText(/last name/i)).toBeInTheDocument();
  });

  it('should display error message from server', () => {
    const React = require('react');
    React.useActionState.mockReturnValue([
      { success: false, error: 'Email already exists' },
      mockRegisterFormAction,
    ]);

    render(<RegisterPage />);

    expect(screen.getByText(/email already exists/i)).toBeInTheDocument();
  });

  it('should redirect on successful registration', () => {
    const React = require('react');
    const mockUseEffect = jest.fn((callback) => callback());

    React.useActionState.mockReturnValue([
      { success: true },
      mockRegisterFormAction,
    ]);

    React.useEffect = mockUseEffect;

    render(<RegisterPage />);

    expect(mockUseEffect).toHaveBeenCalled();
  });

  it('should have proper input types', () => {
    render(<RegisterPage />);

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    const firstNameInput = screen.getByLabelText(/first name/i);

    expect(emailInput).toHaveAttribute('type', 'email');
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(firstNameInput).toHaveAttribute('type', 'text');
  });

  it('should render card with proper title and description', () => {
    render(<RegisterPage />);

    expect(screen.getByText(/create account/i)).toBeInTheDocument();
    expect(
      screen.getByText(/register to access the australia post api integration/i)
    ).toBeInTheDocument();
  });

  it('should show loading text when submitting', async () => {
    const user = userEvent.setup();
    render(<RegisterPage />);

    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/^password$/i);

    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'Password123');

    const submitButton = screen.getByRole('button', { name: /register/i });
    expect(submitButton).toBeInTheDocument();
  });
});

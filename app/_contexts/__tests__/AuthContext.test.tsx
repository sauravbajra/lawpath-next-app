import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { AuthProvider, useAuth } from '../AuthContext';
import { getCurrentUser, logoutAction } from '@/app/actions/auth';

// Mock dependencies
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/app/actions/auth', () => ({
  getCurrentUser: jest.fn(),
  logoutAction: jest.fn(),
}));

const mockGetCurrentUser = getCurrentUser as jest.MockedFunction<typeof getCurrentUser>;
const mockLogoutAction = logoutAction as jest.MockedFunction<typeof logoutAction>;
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>;

describe('AuthContext', () => {
  const mockPush = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseRouter.mockReturnValue({
      push: mockPush,
      replace: jest.fn(),
      prefetch: jest.fn(),
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
    } as any);
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <AuthProvider>{children}</AuthProvider>
  );

  it('should throw error when useAuth is used outside AuthProvider', () => {
    // Suppress console.error for this test
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      renderHook(() => useAuth());
    }).toThrow('useAuth must be used within an AuthProvider');

    consoleError.mockRestore();
  });

  it('should fetch user on mount', async () => {
    const mockUser = {
      id: '1',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      role: 'USER',
    };

    mockGetCurrentUser.mockResolvedValueOnce(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper });

    // Initially loading
    expect(result.current.isLoading).toBe(true);
    expect(result.current.user).toBeNull();

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isSuperAdmin).toBe(false);
    expect(mockGetCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('should set isSuperAdmin to true for SUPER_ADMIN role', async () => {
    const mockUser = {
      id: '1',
      email: 'admin@example.com',
      firstName: 'Admin',
      lastName: 'User',
      role: 'SUPER_ADMIN',
    };

    mockGetCurrentUser.mockResolvedValueOnce(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isSuperAdmin).toBe(true);
  });

  it('should handle user not found (null)', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isSuperAdmin).toBe(false);
  });

  it('should handle getCurrentUser error gracefully', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockGetCurrentUser.mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isSuperAdmin).toBe(false);
    expect(consoleError).toHaveBeenCalledWith(
      'Failed to fetch user:',
      expect.any(Error)
    );

    consoleError.mockRestore();
  });

  it('should logout user and redirect to login', async () => {
    const mockUser = {
      id: '1',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      role: 'USER',
    };

    mockGetCurrentUser.mockResolvedValueOnce(mockUser);
    mockLogoutAction.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(mockUser);

    // Logout
    await act(async () => {
      await result.current.logout();
    });

    expect(mockLogoutAction).toHaveBeenCalledTimes(1);
    expect(result.current.user).toBeNull();
    expect(mockPush).toHaveBeenCalledWith('/login');
  });

  it('should refresh user data', async () => {
    const initialUser = {
      id: '1',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      role: 'USER',
    };

    const updatedUser = {
      id: '1',
      email: 'test@example.com',
      firstName: 'Updated',
      lastName: 'User',
      role: 'SUPER_ADMIN',
    };

    mockGetCurrentUser
      .mockResolvedValueOnce(initialUser)
      .mockResolvedValueOnce(updatedUser);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(initialUser);
    expect(result.current.isSuperAdmin).toBe(false);

    // Refresh user
    await act(async () => {
      await result.current.refreshUser();
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual(updatedUser);
    expect(result.current.isSuperAdmin).toBe(true);
    expect(mockGetCurrentUser).toHaveBeenCalledTimes(2);
  });

  it('should set isLoading to true during refreshUser', async () => {
    const mockUser = {
      id: '1',
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      role: 'USER',
    };

    mockGetCurrentUser.mockResolvedValue(mockUser);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // Call refreshUser
    let refreshPromise: Promise<void>;
    act(() => {
      refreshPromise = result.current.refreshUser();
    });

    // Should be loading immediately
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      await refreshPromise;
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
  });
});

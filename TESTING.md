# Testing Documentation

This document describes the comprehensive testing infrastructure added to the Lawpath Next.js application.

## Overview

The testing setup includes:
- **Unit Tests**: Testing individual functions and utilities (rate limiting, auth, validation, API services)
- **Integration Tests**: Testing GraphQL resolvers with mocked dependencies
- **Component Tests**: Testing React components with Server Actions and user interactions

## Test Statistics

- **Total Test Suites**: 9
- **Total Tests**: 147
- **Coverage Areas**: Rate limiting, auth utilities, validations, API services, GraphQL resolvers, React components, and authentication context
- **Coverage Target**: 70% across all metrics (branches, functions, lines, statements)

## Running Tests

### Basic Commands

```bash
# Run all tests once
npm test

# Run tests in watch mode (re-runs on file changes)
npm run test:watch

# Run tests with coverage report
npm run test:coverage

# Run tests in CI mode (optimized for CI/CD pipelines)
npm run test:ci
```

## Test Structure

### Unit Tests

#### 1. Rate Limiter (`lib/__tests__/rate-limiter.test.ts`)
Tests for `lib/services/rate-limiter.ts` covering:
- ✅ Rate limit tracking per unique key
- ✅ Sliding window algorithm implementation
- ✅ Request blocking when limit exceeded
- ✅ Time window enforcement
- ✅ Automatic cleanup of stale entries
- ✅ Multiple concurrent rate limiters
- ✅ Edge cases (boundary conditions, cleanup timing)

**Key Test Cases**:
- Requests within limit are allowed
- Requests exceeding limit are blocked
- Time window resets correctly
- Cleanup removes only expired entries
- Multiple limiters operate independently

#### 2. Authentication Utilities (`lib/__tests__/auth.test.ts`)
Tests for `lib/services/auth.ts` covering:
- ✅ Password hashing with bcrypt
- ✅ Password verification
- ✅ JWT token generation
- ✅ JWT token verification
- ✅ Token extraction from Authorization headers
- ✅ Full authentication flow integration

**Key Test Cases**:
- Passwords are hashed with different salts
- Correct passwords are verified
- Invalid passwords are rejected
- JWT tokens contain proper claims (userId, email, role)
- Expired/invalid tokens are rejected
- Bearer token extraction handles edge cases

#### 3. Validation Schemas (`lib/__tests__/validations.test.ts`)
Tests for `lib/validations.ts` covering:
- ✅ Login schema validation
- ✅ Registration schema validation with password strength requirements
- ✅ Address verification schema validation
- ✅ Australian postcode validation (4 digits, range 0800-9999)
- ✅ Suburb format validation
- ✅ State enum validation

**Key Test Cases**:
- Email format validation
- Password complexity requirements (min 8 chars, uppercase, lowercase, number)
- Postcode format and range validation
- Suburb accepts letters, spaces, hyphens, apostrophes
- All 8 Australian states are validated

#### 4. Australia Post Service (`lib/__tests__/australia-post.test.ts`)
Tests for `lib/services/australia-post.ts` covering:
- ✅ Successful API calls
- ✅ Query parameter handling (postcode, state)
- ✅ Authorization header inclusion
- ✅ Error handling (400, 401, 404, 500)
- ✅ Network error handling
- ✅ Response parsing
- ✅ Trace ID and correlation ID logging
- ✅ Request duration tracking

**Key Test Cases**:
- API returns locality data correctly
- Multiple localities are handled
- HTTP error codes throw appropriate errors
- Network failures are caught
- Logger is called with correct parameters

### Integration Tests

#### 5. GraphQL Resolvers (`lib/graphql/__tests__/resolvers.test.ts`)
Tests for `lib/graphql/resolvers.ts` covering:
- ✅ Query.me - authenticated user data retrieval
- ✅ Query.searchPostcode - postcode search with authentication and rate limiting
- ✅ Query.verifyAddress - address verification with exact and partial matching
- ✅ Authentication checks on all protected resolvers
- ✅ Input validation
- ✅ Error handling
- ✅ External API error handling

**Key Test Cases**:
- Unauthenticated requests are rejected
- Authenticated user data is retrieved correctly
- Valid addresses are verified (exact match, partial match)
- Invalid addresses return appropriate messages
- Postcode/suburb mismatches are detected
- API errors are handled gracefully
- Input validation rejects invalid data

### Component Tests

#### 6. Authentication Context (`app/_contexts/__tests__/AuthContext.test.tsx`)
Tests for `app/_contexts/AuthContext.tsx` covering:
- ✅ Context provider error handling (useAuth outside provider)
- ✅ User fetching on mount
- ✅ Loading states
- ✅ Super admin role detection
- ✅ Logout functionality with redirect
- ✅ User refresh capability
- ✅ Error handling for failed user fetches

**Key Test Cases**:
- useAuth throws error when used outside AuthProvider
- User data is fetched automatically on mount
- isSuperAdmin is set correctly based on role
- Logout clears user and redirects to login page
- refreshUser updates user data
- Loading states are managed correctly during operations

#### 7. Login Page (`app/login/__tests__/page.test.tsx`)
Tests for `app/login/page.tsx` covering:
- ✅ Form rendering
- ✅ Input field validation (email, password)
- ✅ Real-time validation on blur
- ✅ Server error display
- ✅ Loading states
- ✅ Success redirect
- ✅ Navigation to register page

**Key Test Cases**:
- Form fields are rendered correctly
- Email validation shows appropriate errors
- Required field validation works
- Server errors are displayed to users
- Loading text appears during submission

#### 8. Register Page (`app/register/__tests__/page.test.tsx`)
Tests for `app/register/page.tsx` covering:
- ✅ Form rendering with all fields
- ✅ Password strength validation
- ✅ Name validation (optional, max 50 chars)
- ✅ Email validation
- ✅ Server error handling
- ✅ Success redirect
- ✅ Navigation to login page

**Key Test Cases**:
- Password requires uppercase, lowercase, and number
- Password must be at least 8 characters
- Names are optional but validated if provided
- First name and last name are trimmed
- Registration errors are displayed

#### 9. Address Verification Page (`app/__tests__/page.test.tsx`)
Tests for `app/page.tsx` covering:
- ✅ Form rendering
- ✅ Postcode validation (format and range)
- ✅ Suburb validation (letters, spaces, hyphens, apostrophes)
- ✅ State select rendering
- ✅ Form data persistence to localStorage
- ✅ Form clearing
- ✅ Logout functionality
- ✅ Super admin features (View Logs button)
- ✅ Verification results display
- ✅ Loading states

**Key Test Cases**:
- Postcode must be exactly 4 digits
- Postcode must be between 0800 and 9999
- Suburb validation accepts valid characters
- Form data is saved to localStorage
- Clear button removes saved data
- Super admin sees "View Logs" button

## Test Configuration

### Jest Configuration (`jest.config.js`)
- Uses Next.js Jest configuration
- Setup file: `jest.setup.js`
- Test environment: jsdom (for React component testing)
- Module path mapping: `@/` → project root
- Coverage thresholds: 70% across all metrics

### Test Setup (`jest.setup.js`)
Includes:
- Testing Library Jest DOM matchers
- Mock environment variables
- Mock Next.js router
- Mock Apollo Client
- Console error/warn suppression

## Coverage Goals

### Target Thresholds
The coverage thresholds configured in `jest.config.js` are:
- **Branches**: 70%
- **Functions**: 70%
- **Lines**: 70%
- **Statements**: 70%

To view detailed coverage report:
```bash
npm run test:coverage
```

This generates a coverage report in the `coverage/` directory.

## Writing New Tests

### Adding Unit Tests

Create a `__tests__` folder next to the file you're testing:

```typescript
// lib/__tests__/my-utility.test.ts
import { myFunction } from '../my-utility';

describe('myFunction', () => {
  it('should do something', () => {
    const result = myFunction('input');
    expect(result).toBe('expected output');
  });
});
```

### Adding Component Tests

```typescript
// app/my-page/__tests__/page.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MyPage from '../page';

describe('MyPage', () => {
  it('should render form', () => {
    render(<MyPage />);
    expect(screen.getByLabelText(/field name/i)).toBeInTheDocument();
  });

  it('should handle user input', async () => {
    const user = userEvent.setup();
    render(<MyPage />);

    const input = screen.getByLabelText(/field name/i);
    await user.type(input, 'test value');

    expect(input).toHaveValue('test value');
  });
});
```

## Mocking

### Mocking External Services

```typescript
jest.mock('@/lib/services/australia-post', () => ({
  australiaPostService: {
    searchPostcode: jest.fn(),
  },
}));
```

### Mocking Prisma

```typescript
jest.mock('@/lib/db/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}));
```

### Mocking Next.js Router

Already set up in `jest.setup.js`. Access via:
```typescript
const { useRouter } = require('next/navigation');
const mockPush = useRouter().push;
```

## Testing Server Actions

The application uses Next.js Server Actions for authentication (`app/actions/auth.ts`). These are tested indirectly through component tests:

### Mocking Server Actions

```typescript
// Mock the auth actions module
jest.mock('@/app/actions/auth', () => ({
  loginAction: jest.fn(),
  registerAction: jest.fn(),
  getCurrentUser: jest.fn(),
  logoutAction: jest.fn(),
  isSuperAdmin: jest.fn(),
}));

// In tests, import and configure the mock
import { loginAction } from '@/app/actions/auth';

it('should call loginAction on form submit', async () => {
  const mockLoginAction = loginAction as jest.MockedFunction<typeof loginAction>;
  mockLoginAction.mockResolvedValue({ success: true, user: mockUser });

  // ... render component and submit form ...

  expect(mockLoginAction).toHaveBeenCalledWith(expect.any(FormData));
});
```

### Testing Rate Limited Actions

Server Actions include rate limiting that's applied before the business logic:

```typescript
it('should show rate limit error when too many attempts', async () => {
  const mockLoginAction = loginAction as jest.MockedFunction<typeof loginAction>;
  mockLoginAction.mockResolvedValue({
    success: false,
    error: 'Too many login attempts. Please try again later.',
  });

  // ... test rate limit error handling ...
});
```

## Common Testing Patterns

### Testing Async Functions

```typescript
it('should handle async operation', async () => {
  const result = await someAsyncFunction();
  expect(result).toBeDefined();
});
```

### Testing Error Handling

```typescript
it('should throw error on invalid input', async () => {
  await expect(
    functionThatThrows()
  ).rejects.toThrow('Expected error message');
});
```

### Testing User Interactions

```typescript
it('should submit form on button click', async () => {
  const user = userEvent.setup();
  render(<MyForm />);

  const button = screen.getByRole('button', { name: /submit/i });
  await user.click(button);

  await waitFor(() => {
    expect(mockSubmitHandler).toHaveBeenCalled();
  });
});
```

## CI/CD Integration

For continuous integration pipelines, use:
```bash
npm run test:ci
```

This command:
- Runs tests without watch mode
- Generates coverage reports
- Limits workers for better performance in CI environments
- Fails if coverage thresholds are not met

## Troubleshooting

### Tests Running Slowly
- Use `npm run test:ci` with limited workers
- Consider splitting large test files
- Mock expensive operations (database, external APIs)

### Tests Failing in CI but Passing Locally
- Check environment variables
- Verify Node.js version matches
- Clear Jest cache: `npx jest --clearCache`

### Coverage Not Meeting Thresholds
- Run `npm run test:coverage` to see detailed report
- Focus on untested branches and functions
- Add tests for edge cases

## Testing Rate Limiting

The application uses in-memory rate limiting for both authentication and API endpoints:

```typescript
// lib/__tests__/rate-limiter.test.ts demonstrates testing patterns
import { RateLimiter } from '@/lib/services/rate-limiter';

describe('RateLimiter', () => {
  it('should allow requests within limit', async () => {
    const limiter = new RateLimiter({
      windowMs: 1000,
      maxAttempts: 5,
    });

    // Make 5 requests - all should succeed
    for (let i = 0; i < 5; i++) {
      const result = await limiter.check('test-key');
      expect(result.allowed).toBe(true);
    }
  });

  it('should block requests exceeding limit', async () => {
    const limiter = new RateLimiter({
      windowMs: 1000,
      maxAttempts: 5,
    });

    // Make 5 requests (allowed), then 6th should be blocked
    for (let i = 0; i < 5; i++) {
      await limiter.check('test-key');
    }

    const result = await limiter.check('test-key');
    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBeGreaterThan(0);
  });
});
```

## Best Practices

1. **Test Behavior, Not Implementation**: Focus on what the code does, not how it does it
2. **Use Descriptive Test Names**: Test names should clearly describe what they verify
3. **Arrange-Act-Assert Pattern**: Structure tests with setup, execution, and verification
4. **Mock External Dependencies**: Don't make real API calls or database queries
5. **Test Edge Cases**: Include tests for error conditions and boundary values
6. **Keep Tests Fast**: Unit tests should run in milliseconds
7. **Use Testing Library Best Practices**: Query by accessible roles and labels
8. **Clean Up After Tests**: Reset mocks and clear state between tests
9. **Test Server Actions Through Components**: Server Actions are best tested through their component consumers
10. **Test Rate Limiting Behavior**: Verify both allowed and blocked scenarios for rate-limited endpoints
11. **Mock Time-Dependent Code**: Use `jest.useFakeTimers()` for testing timeouts and intervals

## Additional Resources

- [Jest Documentation](https://jestjs.io/)
- [Testing Library](https://testing-library.com/docs/react-testing-library/intro/)
- [Next.js Testing](https://nextjs.org/docs/testing)
- [Testing Library Queries](https://testing-library.com/docs/queries/about)

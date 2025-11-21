'use client';

import { useState, useEffect } from 'react';
import { useLazyQuery } from '@apollo/client/react';
import { SEARCH_POSTCODE_QUERY, VERIFY_ADDRESS_QUERY } from '@/graphql/queries';

interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
}

interface Locality {
  category: string;
  id: number;
  latitude: number;
  location: string;
  longitude: number;
  postcode: string;
  state: string;
}

export default function Home() {
  const [isLogin, setIsLogin] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState('');

  // Auth form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchState, setSearchState] = useState('');

  // Verification form state
  const [verifyPostcode, setVerifyPostcode] = useState('');
  const [verifySuburb, setVerifySuburb] = useState('');
  const [verifyState, setVerifyState] = useState('');

  // Loading states for auth
  const [authLoading, setAuthLoading] = useState(false);

  // Apollo queries
  const [searchPostcode, { data: searchData, loading: searchLoading, error: searchError }] = useLazyQuery(SEARCH_POSTCODE_QUERY);
  const [verifyAddress, { data: verifyData, loading: verifyLoading, error: verifyError }] = useLazyQuery(VERIFY_ADDRESS_QUERY);

  // Load token from localStorage on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      setToken(storedToken);
      // Optionally fetch user data here with ME_QUERY
    }
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAuthLoading(true);

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const body = isLogin
        ? { email, password }
        : { email, password, firstName, lastName };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('token', data.token);

      // Clear form
      setEmail('');
      setPassword('');
      setFirstName('');
      setLastName('');
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setError('Please enter a search query');
      return;
    }

    setError('');

    try {
      await searchPostcode({
        variables: {
          q: searchQuery,
          state: searchState || undefined,
        },
      });
    } catch (err: any) {
      setError(err.message || 'Search failed');
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!verifyPostcode.trim() || !verifySuburb.trim() || !verifyState) {
      setError('Please fill in all verification fields');
      return;
    }

    setError('');

    try {
      await verifyAddress({
        variables: {
          postcode: verifyPostcode,
          suburb: verifySuburb,
          state: verifyState,
        },
      });
    } catch (err: any) {
      setError(err.message || 'Verification failed');
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setSearchQuery('');
    setSearchState('');
    setVerifyPostcode('');
    setVerifySuburb('');
    setVerifyState('');
    localStorage.removeItem('token');
  };

  const results = searchData?.searchPostcode?.localities || [];
  const verificationResult = verifyData?.verifyAddress;

  if (token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">
                  Welcome, {user?.firstName || user?.email || 'User'}
                </h1>
                <p className="text-gray-600">Australia Post API Integration</p>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition"
              >
                Logout
              </button>
            </div>

            <form onSubmit={handleSearch} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <input
                    type="text"
                    placeholder="Search by postcode or location (e.g., 3004 or Melbourne)"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <select
                    value={searchState}
                    onChange={(e) => setSearchState(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">All States</option>
                    <option value="VIC">VIC</option>
                    <option value="NSW">NSW</option>
                    <option value="QLD">QLD</option>
                    <option value="SA">SA</option>
                    <option value="WA">WA</option>
                    <option value="TAS">TAS</option>
                    <option value="NT">NT</option>
                    <option value="ACT">ACT</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={searchLoading}
                className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition disabled:bg-blue-300"
              >
                {searchLoading ? 'Searching...' : 'Search'}
              </button>
            </form>

            {(error || searchError) && (
              <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-md">
                {error || searchError?.message}
              </div>
            )}
          </div>

          {/* Address Verification Form */}
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Address Verification</h2>
            <p className="text-sm text-gray-600 mb-4">
              Verify if a postcode, suburb, and state combination is valid
            </p>

            <form onSubmit={handleVerify} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Postcode *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., 3004"
                    value={verifyPostcode}
                    onChange={(e) => setVerifyPostcode(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Suburb *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Melbourne"
                    value={verifySuburb}
                    onChange={(e) => setVerifySuburb(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    State *
                  </label>
                  <select
                    value={verifyState}
                    onChange={(e) => setVerifyState(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    required
                  >
                    <option value="">Select State</option>
                    <option value="VIC">VIC</option>
                    <option value="NSW">NSW</option>
                    <option value="QLD">QLD</option>
                    <option value="SA">SA</option>
                    <option value="WA">WA</option>
                    <option value="TAS">TAS</option>
                    <option value="NT">NT</option>
                    <option value="ACT">ACT</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={verifyLoading}
                className="w-full px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition disabled:bg-green-300"
              >
                {verifyLoading ? 'Verifying...' : 'Verify Address'}
              </button>
            </form>

            {verifyError && (
              <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-md">
                {verifyError.message}
              </div>
            )}

            {verificationResult && (
              <div className={`mt-4 p-4 rounded-md ${
                verificationResult.isValid
                  ? 'bg-green-100 border border-green-300'
                  : 'bg-yellow-100 border border-yellow-300'
              }`}>
                <div className="flex items-start">
                  <div className={`flex-shrink-0 ${
                    verificationResult.isValid ? 'text-green-600' : 'text-yellow-600'
                  }`}>
                    {verificationResult.isValid ? (
                      <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  <div className="ml-3 flex-1">
                    <h3 className={`text-sm font-medium ${
                      verificationResult.isValid ? 'text-green-800' : 'text-yellow-800'
                    }`}>
                      {verificationResult.isValid ? 'Valid Address' : 'Invalid Address'}
                    </h3>
                    <p className={`mt-1 text-sm ${
                      verificationResult.isValid ? 'text-green-700' : 'text-yellow-700'
                    }`}>
                      {verificationResult.message}
                    </p>
                    {verificationResult.matchedLocality && (
                      <div className="mt-3 p-3 bg-white rounded border border-green-200">
                        <p className="text-sm font-semibold text-gray-800">
                          {verificationResult.matchedLocality.location}
                        </p>
                        <p className="text-sm text-gray-600">
                          {verificationResult.matchedLocality.postcode}, {verificationResult.matchedLocality.state}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Category: {verificationResult.matchedLocality.category}
                        </p>
                        <p className="text-xs text-gray-500">
                          Coordinates: {verificationResult.matchedLocality.latitude.toFixed(6)}, {verificationResult.matchedLocality.longitude.toFixed(6)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {results.length > 0 && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4">
                Search Results ({results.length})
              </h2>
              <div className="space-y-3">
                {results.map((locality: Locality) => (
                  <div
                    key={locality.id}
                    className="p-4 border border-gray-200 rounded-md hover:bg-gray-50 transition"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-semibold text-lg text-gray-800">
                          {locality.location}
                        </h3>
                        <p className="text-gray-600">
                          Postcode: {locality.postcode} | State: {locality.state}
                        </p>
                        <p className="text-sm text-gray-500">
                          Category: {locality.category}
                        </p>
                      </div>
                      <div className="text-right text-sm text-gray-500">
                        <div>Lat: {locality.latitude.toFixed(6)}</div>
                        <div>Long: {locality.longitude.toFixed(6)}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-md p-8">
        <h1 className="text-2xl font-bold text-center text-gray-800 mb-2">
          {isLogin ? 'Login' : 'Create Account'}
        </h1>
        <p className="text-center text-sm text-gray-500 mb-6">
          Using Apollo Client for GraphQL
        </p>

        <form onSubmit={handleAuth} className="space-y-4">
          {!isLogin && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-100 text-red-700 rounded-md text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition disabled:bg-blue-300"
          >
            {authLoading ? 'Loading...' : isLogin ? 'Login' : 'Register'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            {isLogin
              ? "Don't have an account? Register"
              : 'Already have an account? Login'}
          </button>
        </div>
      </div>
    </div>
  );
}

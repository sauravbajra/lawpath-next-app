'use client';

import { useState, useEffect } from 'react';
import { useLazyQuery } from '@apollo/client/react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { VERIFY_ADDRESS_QUERY } from '@/lib/graphql/queries';
import { verifyAddressSchema, VerifyAddressInput } from '@/lib/validations';
import { LocationMap } from '@/components/LocationMap';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/app/_contexts/AuthContext';

const FORM_STORAGE_KEY = 'address-verification-form';

interface FormState {
  postcode: string;
  suburb: string;
  state: string;
}

interface MatchedLocality {
  id: string;
  category: string;
  latitude: number;
  location: string;
  longitude: number;
  postcode: string;
  state: string;
}

interface VerifyAddressData {
  verifyAddress: {
    isValid: boolean;
    message: string;
    matchedLocality: MatchedLocality | null;
  };
}

export default function Home() {
  const { isSuperAdmin: isSuperAdminUser, isLoading: authLoading, logout: handleLogout } = useAuth();
  const [showResults, setShowResults] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
    setValue,
    getValues,
  } = useForm<VerifyAddressInput>({
    resolver: zodResolver(verifyAddressSchema),
    mode: 'onBlur',
    defaultValues: {
      postcode: '',
      suburb: '',
      state: undefined,
    },
  });

  // Load saved form state on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedForm = localStorage.getItem(FORM_STORAGE_KEY);
      if (savedForm) {
        try {
          const parsed: FormState = JSON.parse(savedForm);
          if (parsed.postcode) setValue('postcode', parsed.postcode);
          if (parsed.suburb) setValue('suburb', parsed.suburb);
          if (parsed.state) setValue('state', parsed.state as any);
        } catch (error) {
          console.error('Failed to parse saved form state:', error);
        }
      }
    }
  }, [setValue]);

  // Save form state on blur
  const saveFormState = () => {
    const currentValues = getValues();
    if (currentValues.postcode || currentValues.suburb || currentValues.state) {
      if (typeof window !== 'undefined') {
        localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(currentValues));
      }
    }
  };

  // Apollo queries
  const [verifyAddress, { data: verifyData, loading: verifyLoading, error: verifyError }] = useLazyQuery<VerifyAddressData>(VERIFY_ADDRESS_QUERY);

  const handleVerify = async (data: VerifyAddressInput) => {
    try {
      await verifyAddress({
        variables: data,
      });
      setShowResults(true);
    } catch (err: any) {
      console.error('Verification failed:', err);
      setShowResults(true);
    }
  };

  const handleLogoutClick = async () => {
    // Clear saved form state on logout
    if (typeof window !== 'undefined') {
      localStorage.removeItem(FORM_STORAGE_KEY);
    }
    await handleLogout();
  };

  const handleClearForm = () => {
    reset();
    setShowResults(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(FORM_STORAGE_KEY);
    }
  };

  const verificationResult = verifyData?.verifyAddress;

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <Card className="mb-6">
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle className="text-2xl">Australia Post API Integration</CardTitle>
                <CardDescription className="mt-1.5">Address Verification Service</CardDescription>
              </div>
              <div className="flex gap-3">
                {!authLoading && isSuperAdminUser && (
                  <Button asChild variant="outline">
                    <a href="/logs">View Logs</a>
                  </Button>
                )}
                <Button onClick={handleLogoutClick} variant="default">
                  Logout
                </Button>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Address Verification Form */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Address Verification
            </CardTitle>
            <CardDescription>
              Enter an Australian address to verify its validity against Australia Post data
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(handleVerify)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="postcode" className="flex items-center gap-1">
                    <svg className="h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
                    </svg>
                    Postcode
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="postcode"
                    type="text"
                    placeholder="e.g., 3004"
                    maxLength={4}
                    className={errors.postcode ? 'border-destructive' : ''}
                    {...register('postcode', {
                      onBlur: saveFormState,
                    })}
                  />
                  {errors.postcode && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      {errors.postcode.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="suburb" className="flex items-center gap-1">
                    <svg className="h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                    Suburb
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="suburb"
                    type="text"
                    placeholder="e.g., Melbourne"
                    className={errors.suburb ? 'border-destructive' : ''}
                    {...register('suburb', {
                      onBlur: saveFormState,
                    })}
                  />
                  {errors.suburb && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      {errors.suburb.message}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="state" className="flex items-center gap-1">
                    <svg className="h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                    </svg>
                    State
                    <span className="text-destructive">*</span>
                  </Label>
                  <Controller
                    name="state"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value);
                          // Save after state selection (select auto-closes, so save immediately)
                          setTimeout(saveFormState, 0);
                        }}
                      >
                        <SelectTrigger id="state" className={errors.state ? 'border-destructive' : ''}>
                          <SelectValue placeholder="Select a state" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NSW">NSW - New South Wales</SelectItem>
                          <SelectItem value="VIC">VIC - Victoria</SelectItem>
                          <SelectItem value="QLD">QLD - Queensland</SelectItem>
                          <SelectItem value="SA">SA - South Australia</SelectItem>
                          <SelectItem value="WA">WA - Western Australia</SelectItem>
                          <SelectItem value="TAS">TAS - Tasmania</SelectItem>
                          <SelectItem value="NT">NT - Northern Territory</SelectItem>
                          <SelectItem value="ACT">ACT - Australian Capital Territory</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.state && (
                    <p className="text-sm text-destructive flex items-center gap-1">
                      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      {errors.state.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-3 justify-center">
                <Button
                  type="submit"
                  disabled={verifyLoading}
                  size="default"
                >
                  {verifyLoading ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Verifying...
                    </>
                  ) : (
                    <>
                      <svg className="-ml-1 mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Verify Address
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={handleClearForm}
                  disabled={verifyLoading}
                >
                  <svg className="-ml-1 mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Clear
                </Button>
              </div>
            </form>

            {showResults && verifyError && (
              <Alert variant="destructive" className="mt-6">
                <div className="flex items-center gap-2">
                  <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <AlertDescription className="font-medium">{verifyError.message}</AlertDescription>
                </div>
              </Alert>
            )}

            {showResults && verificationResult && (
              <>
                <div className="my-6 border-t border-border"></div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      verificationResult.isValid
                        ? 'bg-green-100 text-green-600'
                        : 'bg-red-100 text-red-600'
                    }`}>
                      {verificationResult.isValid ? (
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                    <div>
                      <h3 className={`font-semibold ${
                        verificationResult.isValid ? 'text-green-900' : 'text-red-900'
                      }`}>
                        {verificationResult.isValid ? 'Address Verified' : 'Verification Failed'}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {verificationResult.message}
                      </p>
                    </div>
                  </div>

                  {verificationResult.matchedLocality && (
                    <div className="space-y-4 mt-6">
                      <Card className="border-green-200 bg-green-50/50">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <svg className="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            Matched Location Details
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Suburb</p>
                              <p className="font-semibold text-lg">
                                {verificationResult.matchedLocality.location}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Postcode & State</p>
                              <p className="font-semibold text-lg">
                                {verificationResult.matchedLocality.postcode}, {verificationResult.matchedLocality.state}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Category</p>
                              <Badge variant="secondary" className="mt-1">
                                {verificationResult.matchedLocality.category}
                              </Badge>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">Coordinates</p>
                              <p className="text-sm font-mono">
                                {verificationResult.matchedLocality.latitude.toFixed(6)}, {verificationResult.matchedLocality.longitude.toFixed(6)}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Google Maps Display */}
                      <Card>
                        <CardContent className="p-0">
                          <LocationMap
                            latitude={verificationResult.matchedLocality.latitude}
                            longitude={verificationResult.matchedLocality.longitude}
                            locationName={verificationResult.matchedLocality.location}
                            postcode={verificationResult.matchedLocality.postcode}
                            state={verificationResult.matchedLocality.state}
                          />
                        </CardContent>
                      </Card>
                    </div>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

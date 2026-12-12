import { usePreference } from '@/hooks/usePreference';
import { DEFAULT_CURRENCY, getCurrency } from '@/lib/money';

export function useOnboardingDone() {
  return usePreference<boolean>('onboardingDone', false);
}

export function useCurrency() {
  const [code, setCode, ready] = usePreference<string>('currency', DEFAULT_CURRENCY);
  return { code, currency: getCurrency(code), setCode, ready };
}

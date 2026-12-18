import { Redirect } from 'expo-router';
import { useAuth } from '../lib/auth';
import { Loading } from './ui';

/** Stack screens sit outside the tab layout, so they need their own login check. */
export function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  return children;
}

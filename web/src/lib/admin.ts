import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'

/** Whether the signed-in person may open /admin. Answers only for themself. */
export function useIsAdmin() {
  return useQuery({
    queryKey: ['is-admin'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_admin')
      if (error) return false
      return data === true
    },
    staleTime: Infinity,
  })
}

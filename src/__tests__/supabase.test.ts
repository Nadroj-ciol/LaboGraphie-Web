import { describe, it, expect } from 'vitest';
import { supabase } from '@/integrations/supabase/client';

describe('Test technique : API Supabase', () => {
  it('devrait initialiser le client Supabase', () => {
    expect(supabase).toBeDefined();
  });

  it('devrait pouvoir se connecter et exécuter une requête basique', async () => {
    // Test a simple query to a public table or just check if it doesn't throw auth errors immediately on a simple call.
    // If the table 'blogs' exists, it should return data or an empty array, but no connection error.
    const { data, error } = await supabase.from('blogs').select('*').limit(1);
    
    // We just want to check that the network call succeeded, even if it returns empty data or a permission error.
    // A connection failure would typically throw or return a specific network error.
    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });
});

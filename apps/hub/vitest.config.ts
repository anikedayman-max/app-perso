import react from '@vitejs/plugin-react';

// Component rendering tests do not need the production PWA/Supabase configuration.
export default {
  plugins: [react()],
  test: { include: ['tests/*.test.tsx'] },
};

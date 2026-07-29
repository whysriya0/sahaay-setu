export default function NotFound() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'var(--font-sans, system-ui, sans-serif)',
      background: '#0d0d12',
      color: '#e8e6e1',
      gap: 16,
    }}>
      <div style={{ fontSize: '3rem', fontWeight: 700, letterSpacing: '-0.04em' }}>404</div>
      <div style={{ fontSize: '1.1rem', color: '#888', marginBottom: 24 }}>Page not found</div>
      <a href="/" style={{
        padding: '10px 24px',
        background: 'hsl(164, 70%, 46%)',
        color: '#000',
        borderRadius: 8,
        fontWeight: 600,
        textDecoration: 'none',
        fontSize: '.9rem',
      }}>← Back to Home</a>
    </div>
  );
}

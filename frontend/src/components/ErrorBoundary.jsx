import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Uncaught UI error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const message =
        this.state.error?.message ||
        'Unexpected UI error occurred. Please reload and try again.';

      return (
        <div style={styles.page}>
          <div style={styles.card}>
            <h1 style={styles.title}>Something went wrong</h1>
            <p style={styles.message}>{message}</p>
            <div style={styles.row}>
              <button type="button" onClick={this.handleReload} style={styles.primary}>
                Reload App
              </button>
              <button type="button" onClick={this.handleReset} style={styles.secondary}>
                Try Recover
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0b1220',
    color: '#e5e7eb',
    padding: '24px',
  },
  card: {
    maxWidth: '560px',
    width: '100%',
    background: '#111827',
    border: '1px solid #1f2937',
    borderRadius: '14px',
    padding: '24px',
  },
  title: {
    margin: 0,
    fontSize: '24px',
    lineHeight: 1.2,
  },
  message: {
    marginTop: '12px',
    marginBottom: '20px',
    color: '#cbd5e1',
    wordBreak: 'break-word',
  },
  row: {
    display: 'flex',
    gap: '10px',
    flexWrap: 'wrap',
  },
  primary: {
    border: 'none',
    borderRadius: '10px',
    padding: '10px 14px',
    background: '#06b6d4',
    color: '#031525',
    cursor: 'pointer',
    fontWeight: 600,
  },
  secondary: {
    border: '1px solid #334155',
    borderRadius: '10px',
    padding: '10px 14px',
    background: 'transparent',
    color: '#e2e8f0',
    cursor: 'pointer',
    fontWeight: 500,
  },
};

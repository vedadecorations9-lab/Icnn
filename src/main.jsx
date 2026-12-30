import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import './index.css';
import './styles/admin-portal.css';
import { ConvexProvider, ConvexProviderWithAuth } from 'convex/react';
import { convex } from './convexClient';
import { ClerkProvider } from '@clerk/react';
import { useConvexClerkAuth } from './hooks/useConvexClerkAuth';

const PUBLISHABLE_KEY =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  import.meta.env.CLERK_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

let content = <App />;

if (convex && PUBLISHABLE_KEY) {
  content = (
    <ConvexProviderWithAuth client={convex} useAuth={useConvexClerkAuth}>
      <App />
    </ConvexProviderWithAuth>
  );
} else if (convex) {
  content = (
    <ConvexProvider client={convex}>
      <App />
    </ConvexProvider>
  );
}

if (PUBLISHABLE_KEY) {
  content = (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/">
      {content}
    </ClerkProvider>
  );
}

const rootContent = (
  <React.StrictMode>
    <ErrorBoundary>
      {content}
    </ErrorBoundary>
  </React.StrictMode>
);

ReactDOM.createRoot(document.getElementById('root')).render(rootContent);

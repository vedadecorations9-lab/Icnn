import { execSync } from 'node:child_process';

// Only attempt convex deploy if a valid secret deploy key is explicitly provided
const deployKey = process.env.CONVEX_DEPLOY_KEY;

if (deployKey) {
  console.log('⚡ [Convex] CONVEX_DEPLOY_KEY detected! Deploying database functions and auto-injecting deployment URL...');
  try {
    // Official Convex CI deploy pattern:
    // It deploys functions & schema to Convex Cloud, automatically retrieves the deployment URL,
    // injects VITE_CONVEX_URL into the environment, and runs vite build.
    execSync('npx convex deploy --cmd "npx vite build"', { stdio: 'inherit' });
    console.log('✅ [Convex] Successfully deployed backend and built frontend bundle!');
    process.exit(0);
  } catch (err) {
    // Stop here so Vercel keeps the previous working version. Publishing a frontend that does not
    // match the database functions would drop visitors into local-only mode and lose their bookings.
    console.error('❌ [Convex] Deployment failed. Keeping the current live version:', err.message);
    process.exit(1);
  }
} else {
  console.log('ℹ️ [Convex] No CONVEX_DEPLOY_KEY set in environment, building frontend directly.');
}

console.log('📦 [Vite] Building frontend bundle...');
execSync('npx vite build', { stdio: 'inherit' });


// Lets Convex verify the Clerk session of whoever is calling.
// The issuer is this site's own Clerk instance, so no other app shares it.
export default {
  providers: [
    {
      type: 'customJwt',
      issuer: 'https://clerk.iconpartyhire.com.au',
      jwks: 'https://clerk.iconpartyhire.com.au/.well-known/jwks.json',
      algorithm: 'RS256'
    }
  ]
};

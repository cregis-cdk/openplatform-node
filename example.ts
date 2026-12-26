import { CregisCdkClient, SDKConfig } from './src';

// Example usage

const config: SDKConfig = {
  baseUrl: 'https://api.cregis.com',
  appId: 'your-app-id',
  appSecret: 'your-app-secret',
  timeout: 30000,
  debug: true,
};

// Initialize SDK
const sdk = new CregisCdkClient(config);

// Get Auth Service
const authService = sdk.getAuthService();

// Get OAuth token
async function example() {
  try {
    // 1. Get access token
    const token = await authService.getToken();
    // Never log the token value — it's a credential.
    console.log('Access token acquired:', token.accessToken ? 'yes' : 'no');

    // 2. Get authorization
    const auth = await authService.getAuthorization('your-authorization-id');
    if (auth) {
      // 3. Use services with authorization
      // Treasury Unit operations
      // Payment operations
      // Transfer operations
      // etc.
    }
  } catch (error) {
    if (error instanceof Error) {
      console.error('Error:', error.message);
    }
  }
}

example();

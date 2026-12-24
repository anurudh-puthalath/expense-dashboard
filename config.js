// The Google OAuth client ID. It is public by design: it only works from the web addresses
// listed on it in Google Cloud. Never put a client secret, a Sheet link or any spending data in this repo.
export const CLIENT_ID = '1020434442858-mb6b3f89jpmehqusuid0lka0kc8ifrpo.apps.googleusercontent.com';

// Categories that are money moving, not money spent. Same as NOT_SPEND_CATEGORIES in the tracker's script.
export const NOT_SPEND = ['Card bill payment', 'Savings transfer', 'Self transfer'];

/**
 * Prints the stored form of a password, for creating a user by hand in SQL.
 *   npm run hash-password -- "TheNewPassword1"
 */
import { hashPassword } from '../src/core/auth/passwords.js';

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run hash-password -- "<password>"');
  process.exit(1);
}
console.log(await hashPassword(password));

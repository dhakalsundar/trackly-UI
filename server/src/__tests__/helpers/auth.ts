import bcrypt from 'bcryptjs';
import { User, type UserRole } from '../../models';
import { ACCESS_COOKIE } from '../../utils/cookies';
import { signAccessToken } from '../../utils/token';

let counter = 0;

/** Creates a verified user and returns an access-token cookie string for requests. */
export async function createUserWithAuth(role: UserRole = 'user'): Promise<{
  userId: string;
  email: string;
  cookie: string;
}> {
  counter += 1;
  const email = `user${counter}-${Date.now()}@test.com`;
  const user = await User.create({
    name: `User ${counter}`,
    email,
    passwordHash: await bcrypt.hash('Password1', 10),
    emailVerified: true,
    role,
  });
  const cookie = `${ACCESS_COOKIE}=${signAccessToken(user.id as string, user.role)}`;
  return { userId: user.id as string, email, cookie };
}

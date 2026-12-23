import type { User as UserDto } from '@mcp-ai/shared';
import type { User } from '../../generated/prisma/client.js';

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
  };
}

import {
  createParamDecorator,
  type ExecutionContext,
  UnauthorizedException,
} from "@nestjs/common";

// The signed-in user's id, from the session Better Auth's global guard puts on the request.
// Controllers pass it to services; a user id never comes from the request body or URL.
export const UserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const { user } = context
      .switchToHttp()
      .getRequest<{ user?: { id: string } | null }>();
    if (!user) throw new UnauthorizedException();
    return user.id;
  },
);

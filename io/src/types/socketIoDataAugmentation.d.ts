import "socket.io";

declare module "socket.io" {
  interface SocketData {
    authenticatedUserId?: string;
    /** The `tokenVersion` the connection's access token carried; a newer one in the DB revokes it. */
    tokenVersion?: number;
  }
}

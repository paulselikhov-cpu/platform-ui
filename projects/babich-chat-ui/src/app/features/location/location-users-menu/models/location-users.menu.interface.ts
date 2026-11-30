import { ILocationUser } from "../../../../models/location-users/location-users.interface";


export interface RoomGroup {
  roomId: number;
  roomName: string;
  users: ILocationUser[];
}
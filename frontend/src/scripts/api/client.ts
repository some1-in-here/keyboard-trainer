import axios from "axios";

export const client = axios.create({
    headers: {"X-Requested-With": "KeyboardTrainer"},
    timeout: 15000
});

export interface User {
    id: number;
    name: string;
    email: string
}

export async function currentUser(): Promise<User> {
    return (await client.get<User>("/api/users/me")).data;
}

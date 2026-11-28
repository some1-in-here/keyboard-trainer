import {z} from "zod";

export const email = z.string().trim().email().max(150).transform(value => value.toLowerCase());
export const name = z.string().trim().min(2).max(50);
export const password = z.string().min(6).max(128);
export const loginSchema = z.object({email, password: z.string().min(1).max(128)});
export const profileSchema = z.object({name, email});
export const registerSchema = profileSchema.extend({password});

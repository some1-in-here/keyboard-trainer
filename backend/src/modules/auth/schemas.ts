import {z} from "zod";

export const email = z.string().trim().email().max(150).transform(value => value.toLowerCase());
export const name = z.string().trim().min(2).max(50);
export const password = z.string().min(15).max(128);
export const loginSchema = z.object({email, password: z.string().min(1).max(128)});
export const profileSchema = z.object({name, email});
export const registerSchema = profileSchema.extend({password});

export const currentPassword = z.string().min(1).max(128);
export const changePasswordSchema = z.object({currentPassword, password});
export const updateProfileSchema = profileSchema.extend({currentPassword});
export const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);

import {client, currentUser} from "../api/client";
import type {
    IDataLogin,
    IDataMainData,
    IDataPasswordConfirmation,
    IDataRecover__stageCode,
    IDataRecover__stageEmail,
    IDataRecover__stagePassword,
    IDataRegister,
    IResponseStatistic,
    IStatisticWithText
} from "../types";

export const authenticate = currentUser;
export const signIn = (data: IDataLogin) => client.post("/api/login", data);
export const register = (data: Pick<IDataRegister, "email">) => client.post("/api/register", data);
export const logout = () => client.delete("/api/logout");
export const deleteAccount = (currentPassword: string) => client.delete("/api/deleteaccount", {data: {currentPassword}});
export const changePassword = (data: IDataPasswordConfirmation) => client.put("/api/changepassword", data);
export const changeMainData = (data: IDataMainData) => client.patch("/api/users/me", data);
export const resetProgress = () => client.delete("/api/resetprogress");
export const recoverStageEmail = (data: IDataRecover__stageEmail) => client.post("/api/recover/getcode", data);
export const recoverStageCode = (data: IDataRecover__stageCode) => client.post("/api/recover/verifycode", data);
export const recoverStagePassword = (data: IDataRecover__stagePassword) => client.post("/api/recover/changepassword", data);
export const statisticDataPost = (statistic: IStatisticWithText) => client.post("/api/statistic", {statistic});
export const statisticDataGet = async (which: string, before?: string) => (await client.get<{
    data: IResponseStatistic
}>("/api/statistic", {params: {which, before, limit: 10}})).data.data;

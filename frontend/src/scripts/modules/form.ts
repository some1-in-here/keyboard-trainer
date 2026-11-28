// types
import type {
    IDataErrors,
    IDataLogin,
    IDataRecover__stageCode,
    IDataRecover__stageEmail,
    IDataRecover__stagePassword,
    IDataRegister
} from "../types";

// todo!!! unifying function
async function form(
    validateFunc: (data: IDataRecover__stageEmail | IDataRecover__stageCode | IDataRecover__stagePassword | IDataRegister | IDataLogin) => any,
    serviceFunc: (data: IDataRecover__stageEmail | IDataRecover__stageCode | IDataRecover__stagePassword | IDataRegister | IDataLogin) => Promise<any>,
    next: (data: any) => void | Promise<void>,
    event: SubmitEvent
) {
    event.preventDefault();
    const formData = new FormData(this);

    const data: any = {};
    formData.forEach((value, key) => {
        data[key] = value;
    })
    const errors = await validateFunc(data);

    if (!errors || !Object.keys(errors).length || Object.keys(errors).length === 0) {
        try {
            await serviceFunc(data);

            if (next) {
                await next(data);
            }
        } catch (error) {
            alert(error?.response?.data?.message ?? "Request failed. Please try again.");
        }
    } else {
        this.querySelectorAll("input").forEach((inputElem: Element) => {
            inputElem.classList.remove("input-with-error");
        })
        this.querySelectorAll(".error-description").forEach((errorElem: Element) => {
            errorElem.remove();
        })
        for (const key of Object.keys(errors) as (keyof IDataErrors)[]) {
            const inputWithError = this.querySelector(`input[name="${key}"]`);
            const errorDescriptionElem = document.createElement("div");
            errorDescriptionElem.classList.add("error-description");
            errorDescriptionElem.textContent = errors[key];

            if (!inputWithError) continue;
            inputWithError.classList.add("input-with-error")
            inputWithError.after(errorDescriptionElem);
        }
    }
}

export default form;

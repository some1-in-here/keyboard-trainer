// own modules
import validate from "./validate";
import {register, signIn} from "../services/services";
import form from "./form";
// types
import type {IDataLogin, IDataRecover__stageEmail} from "../types";
// general statisticData
import {MATCH_PAGES_URL} from "../generalData";

function loginFormListener() {
    const signInFormElem = document.querySelector("#sign-in"),
        registerFormElem = document.querySelector("#register");

    [signInFormElem].forEach(function (signInForm) {
        const bindSignIn = form.bind(signInForm,
            async (data: IDataLogin) => await validate(data, "signIn"),
            async (data: IDataLogin) => await signIn(data),
            () => window.location.href = MATCH_PAGES_URL["testing"].pathname
        );

        signInForm.addEventListener("submit", bindSignIn);
    });

    [registerFormElem].forEach(function (registerForm) {
        const bindRegister = form.bind(registerForm,
            (data: IDataRecover__stageEmail) => validate(data, "email"),
            async (data: IDataRecover__stageEmail) => await register(data),
            () => {
                alert("If registration is available, check your email for a verification link.");
                window.location.href = "/login#sign-in";
            }
        )

        registerForm.addEventListener("submit", bindRegister);
    });
}

export default loginFormListener;



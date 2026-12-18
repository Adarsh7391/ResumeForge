import api from "../../../lib/api.js";

export async function register({ username, email, password, confirmPassword }) {

    try {
        const response = await api.post('/api/auth/register', {
            username, email, password, confirmPassword
        })

        return response.data

    } catch (err) {
        console.error("Register API error:", err)
        throw err
    }

}

export async function login({ email, password }) {

    try {

        const response = await api.post("/api/auth/login", {
            email, password
        })

        return response.data

    } catch (err) {
        console.error("Login API error:", err)
        throw err
    }

}

export async function logout() {
    try {

        const response = await api.post("/api/auth/logout")

        return response.data

    } catch (err) {
        console.error("Logout API error:", err)
        throw err
    }
}

export async function requestPasswordReset(email) {
    const response = await api.post("/api/auth/forgot-password", { email });
    return response.data;
}

export async function resetPassword(token, password) {
    const response = await api.post("/api/auth/reset-password", { token, password });
    return response.data;
}

export async function getMe() {

    try {

        const response = await api.get("/api/auth/get-me")

        return response.data

    } catch (err) {
        console.error("GetMe API error:", err)
        throw err
    }

}

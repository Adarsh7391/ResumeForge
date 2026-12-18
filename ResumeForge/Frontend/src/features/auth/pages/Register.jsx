import React,{useState} from 'react'
import { useNavigate, Link } from 'react-router'
import "../auth.form.scss"
import { useAuth } from '../hooks/useAuth'

const Register = () => {

    const navigate = useNavigate()
    const [ username, setUsername ] = useState("")
    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")
    const [ confirmPassword, setConfirmPassword ] = useState("")
    const [ error, setError ] = useState("")

    const {loading,handleRegister} = useAuth()
    
    const handleSubmit = async (e) => {
        e.preventDefault()
        setError("")
        try {
            if (username.trim().length < 2) throw new Error("Name must be at least 2 characters.")
            if (password.length < 8) throw new Error("Password must be at least 8 characters.")
            if (password !== confirmPassword) throw new Error("Passwords do not match.")
            const success = await handleRegister({username,email,password,confirmPassword})
            if (success) {
                navigate("/")
            }
        } catch (err) {
            const fieldErrors = err.response?.data?.errors?.map((item) => item.message).join(" ")
            setError(fieldErrors || err.response?.data?.message || err.message || "Registration failed. Please check inputs.")
        }
    }

    if(loading){
        return (<main><h1>Loading.......</h1></main>)
    }

    return (
        <main>
            <div className="form-container">
                <h1>Register</h1>
                {error && <div className="error-message" style={{ color: '#e1034d', fontSize: '0.9rem', marginBottom: '0.5rem' }}>{error}</div>}

                <form onSubmit={handleSubmit}>

                    <div className="input-group">
                        <label htmlFor="username">Username</label>
                        <input
                            onChange={(e) => { setUsername(e.target.value) }}
                            type="text" id="username" name='username' placeholder='Enter username' required />
                    </div>
                    <div className="input-group">
                        <label htmlFor="email">Email</label>
                        <input
                            onChange={(e) => { setEmail(e.target.value) }}
                            type="email" id="email" name='email' placeholder='Enter email address' required />
                    </div>
                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <input
                            onChange={(e) => { setPassword(e.target.value) }}
                            type="password" id="password" name='password' minLength={8} maxLength={128} placeholder='At least 8 characters' required />
                    </div>
                    <div className="input-group">
                        <label htmlFor="confirmPassword">Confirm password</label>
                        <input onChange={(e) => setConfirmPassword(e.target.value)} type="password" id="confirmPassword" name="confirmPassword" minLength={8} maxLength={128} required />
                    </div>

                    <button className='button primary-button' disabled={loading}>{loading ? "Creating account…" : "Register"}</button>

                </form>

                <p>Already have an account? <Link to={"/login"} >Login</Link> </p>
            </div>
        </main>
    )
}

export default Register

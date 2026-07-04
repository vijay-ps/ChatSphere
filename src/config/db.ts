import mongoose from 'mongoose'
import dotenv from "dotenv"

dotenv.config()

export const connDB = async (): Promise<void> => {
    try {
        const connStr = process.env.DB_URL
        if (!connStr) {
            throw new Error('DB_URL is not defined in environment variables')
        }

        await mongoose.connect(connStr)

        console.log(`MongoDB Connected!`)

    } catch (error) {
        console.error(`Error: ${(error as Error).message}`)
    }
}
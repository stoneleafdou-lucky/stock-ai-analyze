import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { supabase } from '../lib/supabase'
import { User, LoginRequest, RegisterRequest, AuthResponse } from '../../src/types/user'

export class UserService {
  // 用户注册
  static async register(userData: RegisterRequest): Promise<AuthResponse | null> {
    try {
      // 检查邮箱是否已存在
      const { data: existingUser } = await supabase
        .from('users')
        .select('email')
        .eq('email', userData.email)
        .single()

      if (existingUser) {
        throw new Error('该邮箱已被注册')
      }

      // 加密密码
      const hashedPassword = await bcrypt.hash(userData.password, 10)

      // 创建用户
      const { data: newUser, error } = await supabase
        .from('users')
        .insert([{
          email: userData.email,
          password_hash: hashedPassword,
          name: userData.name,
          plan: 'free',
          query_count: 0
        }])
        .select()
        .single()

      if (error) throw error
      if (!newUser) throw new Error('用户创建失败')

      // 生成JWT令牌
      const token = jwt.sign(
        { userId: newUser.id, email: newUser.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      )

      // 返回用户数据（不包含密码）
      const user: User = {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        plan: newUser.plan,
        query_count: newUser.query_count,
        created_at: newUser.created_at,
        updated_at: newUser.updated_at
      }

      return { user, token }
    } catch (error) {
      console.error('用户注册失败:', error)
      return null
    }
  }

  // 用户登录
  static async login(loginData: LoginRequest): Promise<AuthResponse | null> {
    try {
      // 查找用户
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', loginData.email)
        .single()

      if (error || !user) {
        throw new Error('邮箱或密码错误')
      }

      // 验证密码
      const isPasswordValid = await bcrypt.compare(loginData.password, user.password_hash)
      if (!isPasswordValid) {
        throw new Error('邮箱或密码错误')
      }

      // 生成JWT令牌
      const token = jwt.sign(
        { userId: user.id, email: user.email },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      )

      // 返回用户数据（不包含密码）
      const userData: User = {
        id: user.id,
        email: user.email,
        name: user.name,
        plan: user.plan,
        query_count: user.query_count,
        created_at: user.created_at,
        updated_at: user.updated_at
      }

      return { user: userData, token }
    } catch (error) {
      console.error('用户登录失败:', error)
      return null
    }
  }

  // 获取用户信息
  static async getUserById(userId: string): Promise<User | null> {
    try {
      const { data: user, error } = await supabase
        .from('users')
        .select('id, email, name, plan, query_count, created_at, updated_at')
        .eq('id', userId)
        .single()

      if (error || !user) {
        return null
      }

      return user as User
    } catch (error) {
      console.error('获取用户信息失败:', error)
      return null
    }
  }

  // 更新用户查询次数
  static async incrementQueryCount(userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('users')
        .update({ 
          query_count: supabase.sql('query_count + 1') 
        })
        .eq('id', userId)

      if (error) throw error
      return true
    } catch (error) {
      console.error('更新查询次数失败:', error)
      return false
    }
  }

  // 验证JWT令牌
  static verifyToken(token: string): { userId: string; email: string } | null {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key') as {
        userId: string
        email: string
      }
      return decoded
    } catch (error) {
      console.error('令牌验证失败:', error)
      return null
    }
  }
}
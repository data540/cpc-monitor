import { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import { PrismaAdapter } from '@next-auth/prisma-adapter'
import { prisma } from '@/lib/prisma'
import { isEmailAllowed } from '@/lib/allowed-email'

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),

  providers: [
    GoogleProvider({
      clientId:     process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          scope: [
            'openid',
            'email',
            'profile',
            'https://www.googleapis.com/auth/adwords',
          ].join(' '),
          access_type: 'offline',
          prompt:      'select_account consent', // elegir cuenta siempre: si no, Google sigue con la única sesión abierta del navegador
        },
      },
    }),
  ],

  callbacks: {
    async signIn({ user, account, profile }) {
      // Antes de crear el usuario o guardar nada. Con false, NextAuth vuelve a /login?error=AccessDenied
      if (!isEmailAllowed(user?.email) || (profile as any)?.email_verified === false) return false

      // Persistir/actualizar tokens en BD — el PrismaAdapter no los refresca en logins sucesivos
      // Un login sin el permiso de Google Ads no debe pisar un permiso ya guardado
      const hasAds = account?.scope?.includes('auth/adwords')
      if (account && user?.id && account.access_token && hasAds) {
        try {
          await prisma.account.upsert({
            where: {
              provider_providerAccountId: {
                provider:          account.provider,
                providerAccountId: account.providerAccountId,
              },
            },
            update: {
              access_token: account.access_token,
              expires_at:   account.expires_at ?? null,
              scope:        account.scope ?? undefined,
              // Con un refresh token nuevo, su caducidad también es nueva (Google solo la envía si la app está en modo Testing)
              ...(account.refresh_token ? {
                refresh_token: account.refresh_token,
                refresh_token_expires_in: typeof account.refresh_token_expires_in === 'number' ? account.refresh_token_expires_in : null,
              } : {}),
            },
            create: {
              userId:            user.id,
              type:              account.type,
              provider:          account.provider,
              providerAccountId: account.providerAccountId,
              access_token:      account.access_token,
              refresh_token:     account.refresh_token ?? null,
              expires_at:        account.expires_at ?? null,
              token_type:        account.token_type ?? null,
              scope:             account.scope ?? null,
              id_token:          account.id_token ?? null,
            },
          })
        } catch {
          // El login continúa aunque falle el upsert
        }
      }
      return true
    },
    async redirect({ url, baseUrl }) {
      // Solo rutas propias o URLs del mismo origen (startsWith dejaría pasar https://app.vercel.app.otro.com)
      if (url.startsWith('/') && !url.startsWith('//')) return baseUrl + url
      try { if (new URL(url).origin === new URL(baseUrl).origin) return url } catch {}
      return baseUrl + '/dashboard'
    },
    async jwt({ token, user, account }) {
      // Las sesiones ya abiertas también se cierran si el correo deja de estar permitido:
      // al lanzar un error, NextAuth borra la cookie y trata al usuario como no identificado
      if (!isEmailAllowed(user?.email ?? token.email)) throw new Error('Correo sin acceso a la app')
      if (user) token.id = user.id
      if (account) {
        token.accessToken  = account.access_token
        token.refreshToken = account.refresh_token
        token.expiresAt    = account.expires_at
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id as string
      }
      return session
    },
  },

  pages: {
    signIn: '/login',
    error:  '/login',
  },

  session: {
    strategy: 'jwt',
  },
}

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StyleSheet,
} from 'react-native';
import { ENABLE_DEMO_LOGIN } from '../../config/env';
import { useAuth } from '../../context/AuthContext';
import { COLORS, uiStyles } from '../../styles/theme';

export function WelcomeScreen({ navigation }) {
  return (
    <View style={uiStyles.darkScreen}>
      <View style={{ marginTop: 24 }}>
        <View style={styles.logoBadge}>
          <View style={styles.logoInner} />
        </View>
        <Text style={styles.heroTitle}>ReciclaYa</Text>
        <Text style={styles.heroDesc}>
          Tu residuo, un mejor mañana. Ubica puntos de reciclaje y solicita la recolección de tus
          residuos en Buenaventura fácil y rápido.
        </Text>
      </View>

      <View style={styles.swatchesRow}>
        <View style={[styles.swatch, { backgroundColor: COLORS.brandLime }]} />
        <View style={[styles.swatch, { backgroundColor: COLORS.brandPrimary }]} />
        <View style={[styles.swatch, { backgroundColor: '#145332' }]} />
      </View>

      <View style={{ gap: 12 }}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Register')}
          style={uiStyles.limeBtn}
        >
          <Text style={uiStyles.limeBtnText}>Comenzar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.navigate('Login')}
          style={uiStyles.outlineLightBtn}
        >
          <Text style={uiStyles.outlineLightBtnText}>Iniciar sesión</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function LoginScreen({ navigation }) {
  const { login, loading } = useAuth();
  const [email, setEmail] = useState('valentina@correo.com');
  const [password, setPassword] = useState('123456');
  const [showPass, setShowPass] = useState(false);

  async function handleLogin() {
    if (!email.trim()) {
      Alert.alert('Campo requerido', 'Ingresa tu correo o usuario.');
      return;
    }
    await login({ email, password });
  }

  async function handleQuick(role) {
    await login({ quickRole: role });
  }

  return (
    <ScrollView style={[uiStyles.screen, { paddingHorizontal: 20, paddingTop: 40 }]}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 14 }}>
        <Text style={styles.backLink}>&lt; Volver</Text>
      </TouchableOpacity>

      <Text style={uiStyles.title}>Inicia sesión</Text>
      <Text style={[uiStyles.subtitle, { marginBottom: 22 }]}>
        Accede para ubicar puntos y pedir recolecciones.
      </Text>

      <Text style={styles.label}>Correo o usuario</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="correo@ejemplo.com"
        style={[uiStyles.input, { marginBottom: 14 }]}
      />

      <Text style={styles.label}>Contraseña</Text>
      <View style={[uiStyles.input, styles.passRow, { marginBottom: 8 }]}>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPass}
          placeholder="Escribe tu contraseña"
          style={{ flex: 1, fontSize: 14, color: COLORS.textDark }}
        />
        <TouchableOpacity onPress={() => setShowPass((s) => !s)}>
          <Text style={styles.backLink}>{showPass ? 'Ocultar' : 'Ver'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => Alert.alert('Recuperación', 'Enlace enviado a tu correo registrado.')}
        style={{ alignSelf: 'flex-end', marginBottom: 18 }}
      >
        <Text style={styles.backLink}>¿Olvidaste tu contraseña?</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={handleLogin}
        disabled={loading}
        style={[uiStyles.primaryBtn, { marginBottom: 14 }]}
      >
        <Text style={uiStyles.primaryBtnText}>
          {loading ? 'Ingresando...' : 'Iniciar sesión'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => navigation.navigate('Register')}
        style={{ alignItems: 'center', marginBottom: 22 }}
      >
        <Text style={{ fontSize: 13, color: COLORS.textMuted }}>
          ¿No tienes cuenta?{' '}
          <Text style={{ fontWeight: '700', color: COLORS.brandPrimary }}>Regístrate</Text>
        </Text>
      </TouchableOpacity>

      {ENABLE_DEMO_LOGIN && (
        <View style={[uiStyles.mintBox, { marginBottom: 32 }]}>
          <Text style={styles.demoTitle}>Acceso rápido de prueba:</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity onPress={() => handleQuick('citizen')} style={styles.roleOutlineBtn}>
              <Text style={styles.roleOutlineText}>Ciudadano</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleQuick('manager')} style={styles.roleOutlineBtn}>
              <Text style={styles.roleOutlineText}>Gestor</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleQuick('admin')} style={styles.roleSolidBtn}>
              <Text style={styles.roleSolidText}>Administrador</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

export function RegisterScreen({ navigation }) {
  const { register, loading } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function handleRegister() {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Campos incompletos', 'Completa nombre, correo y contraseña.');
      return;
    }
    await register({ name, email, password });
  }

  return (
    <ScrollView style={[uiStyles.screen, { paddingHorizontal: 20, paddingTop: 40 }]}>
      <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 14 }}>
        <Text style={styles.backLink}>&lt; Volver</Text>
      </TouchableOpacity>

      <Text style={uiStyles.title}>Crea tu cuenta</Text>
      <Text style={[uiStyles.subtitle, { marginBottom: 22 }]}>
        Regístrate para usar ReciclaYa.
      </Text>

      <Text style={styles.label}>Nombre completo</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Valentina Ríos"
        style={[uiStyles.input, { marginBottom: 14 }]}
      />

      <Text style={styles.label}>Correo electrónico</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="valentina@correo.com"
        style={[uiStyles.input, { marginBottom: 14 }]}
      />

      <Text style={styles.label}>Contraseña</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Mínimo 6 caracteres"
        style={[uiStyles.input, { marginBottom: 22 }]}
      />

      <TouchableOpacity
        onPress={handleRegister}
        disabled={loading}
        style={[uiStyles.primaryBtn, { marginBottom: 14 }]}
      >
        <Text style={uiStyles.primaryBtnText}>
          {loading ? 'Registrando...' : 'Registrarme'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Login')} style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 13, color: COLORS.textMuted }}>
          ¿Ya tienes cuenta?{' '}
          <Text style={{ fontWeight: '700', color: COLORS.brandPrimary }}>Inicia sesión</Text>
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  logoBadge: {
    width: 48,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.brandLime,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logoInner: {
    width: 22,
    height: 28,
    borderRadius: 6,
    backgroundColor: COLORS.brandDark,
  },
  heroTitle: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroDesc: {
    marginTop: 10,
    fontSize: 15,
    color: '#D1FAE5',
    lineHeight: 22,
  },
  swatchesRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 16,
  },
  swatch: {
    flex: 1,
    height: 84,
    borderRadius: 16,
  },
  backLink: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.brandPrimary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  passRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  demoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandDark,
    marginBottom: 8,
  },
  roleOutlineBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.brandPrimary,
    alignItems: 'center',
  },
  roleOutlineText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brandPrimary,
  },
  roleSolidBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.brandPrimary,
    alignItems: 'center',
  },
  roleSolidText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
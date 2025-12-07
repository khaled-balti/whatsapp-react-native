import { StatusBar } from 'expo-status-bar';
import { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, TextInput, View, TouchableOpacity, ImageBackground, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import firebase from '../Config';

const auth = firebase.auth();
const database = firebase.database();

export default function CreateUser(props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmedPassword, setConfirmedPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  useEffect(() => {
    let strength = 0;
    if (password.length >= 6) strength++;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    setPasswordStrength(strength);
  }, [password]);

  const setupPresence = (uid) => {
    const userStatusRef = database.ref(`Accounts/${uid}/status`);
    const connectedRef = database.ref('.info/connected');

    connectedRef.on('value', (snapshot) => {
      if (snapshot.val() === false) {
        return;
      }

      const isOfflineForDatabase = {
        state: 'offline',
        last_changed: Date.now(),
      };

      const isOnlineForDatabase = {
        state: 'online',
        last_changed: Date.now(),
      };

      userStatusRef
        .onDisconnect()
        .set(isOfflineForDatabase)
        .then(() => {
          userStatusRef.set(isOnlineForDatabase);
        });
    });
  };

  const handleCreateAccount = () => {
    if (!email || !password || !confirmedPassword) {
      alert('Please fill in all fields');
      return;
    }

    if (password !== confirmedPassword) {
      alert('Passwords do not match');
      return;
    }

    if (password.length < 6) {
      alert('Password must be at least 6 characters');
      return;
    }

    setIsLoading(true);
    auth
      .createUserWithEmailAndPassword(email, password)
      .then(() => {
        const uid = auth.currentUser.uid;
        setupPresence(uid);
        props.navigation.replace('Home', { currentId: uid });
      })
      .catch((error) => {
        setIsLoading(false);
        alert(error.message);
      });
  };

  const getPasswordStrengthColor = () => {
    if (passwordStrength <= 1) return '#e74c3c';
    if (passwordStrength === 2) return '#f39c12';
    if (passwordStrength === 3) return '#f1c40f';
    return '#27ae60';
  };

  const getPasswordStrengthText = () => {
    if (passwordStrength <= 1) return 'Weak';
    if (passwordStrength === 2) return 'Fair';
    if (passwordStrength === 3) return 'Good';
    return 'Strong';
  };

  return (
    <ImageBackground
      source={require('../assets/background.png')}
      style={styles.container}
      blurRadius={2}
    >
      <Animated.View
        style={[
          styles.card,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Ionicons name="person-add" size={40} color="#AEC16F" />
          </View>
        </View>

        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Join us today!</Text>

        <View style={styles.inputContainer}>
          <Ionicons name="mail-outline" size={20} color="#AEC16F" style={styles.inputIcon} />
          <TextInput
            onChangeText={setEmail}
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor="#999"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
          />
        </View>

        <View style={styles.inputContainer}>
          <Ionicons name="lock-closed-outline" size={20} color="#AEC16F" style={styles.inputIcon} />
          <TextInput
            onChangeText={setPassword}
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#999"
            secureTextEntry={!showPassword}
            value={password}
          />
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
            <Ionicons
              name={showPassword ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color="#999"
            />
          </TouchableOpacity>
        </View>

        {password.length > 0 && (
          <View style={styles.strengthContainer}>
            <View style={styles.strengthBars}>
              {[1, 2, 3, 4].map((bar) => (
                <View
                  key={bar}
                  style={[
                    styles.strengthBar,
                    {
                      backgroundColor:
                        bar <= passwordStrength ? getPasswordStrengthColor() : '#e0e0e0',
                    },
                  ]}
                />
              ))}
            </View>
            <Text style={[styles.strengthText, { color: getPasswordStrengthColor() }]}>
              {getPasswordStrengthText()}
            </Text>
          </View>
        )}

        <View style={styles.inputContainer}>
          <Ionicons
            name="shield-checkmark-outline"
            size={20}
            color="#AEC16F"
            style={styles.inputIcon}
          />
          <TextInput
            onChangeText={setConfirmedPassword}
            style={styles.input}
            placeholder="Confirm password"
            placeholderTextColor="#999"
            secureTextEntry={!showConfirmPassword}
            value={confirmedPassword}
          />
          <TouchableOpacity
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            style={styles.eyeIcon}
          >
            <Ionicons
              name={showConfirmPassword ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color="#999"
            />
          </TouchableOpacity>
        </View>

        {confirmedPassword.length > 0 && (
          <View style={styles.matchContainer}>
            <Ionicons
              name={password === confirmedPassword ? 'checkmark-circle' : 'close-circle'}
              size={16}
              color={password === confirmedPassword ? '#27ae60' : '#e74c3c'}
            />
            <Text
              style={[
                styles.matchText,
                { color: password === confirmedPassword ? '#27ae60' : '#e74c3c' },
              ]}
            >
              {password === confirmedPassword ? 'Passwords match' : "Passwords don't match"}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.createButton, isLoading && styles.createButtonDisabled]}
          onPress={handleCreateAccount}
          disabled={isLoading}
        >
          <Text style={styles.createButtonText}>
            {isLoading ? 'Creating account...' : 'Create Account'}
          </Text>
          {!isLoading && <Ionicons name="arrow-forward" size={20} color="#fff" />}
        </TouchableOpacity>

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity style={styles.backButton} onPress={() => props.navigation?.goBack()}>
          <Ionicons name="arrow-back-outline" size={18} color="#AEC16F" />
          <Text style={styles.backButtonText}>Back to Sign In</Text>
        </TouchableOpacity>
      </Animated.View>

      <StatusBar style="light" />
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    padding: 30,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.3,
    shadowRadius: 30,
    elevation: 15,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f0f7e8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: "#AEC16F",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#2c3e50',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#7f8c8d',
    textAlign: 'center',
    marginBottom: 30,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 15,
    marginBottom: 16,
    paddingHorizontal: 15,
    height: 56,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: '#2c3e50',
  },
  eyeIcon: {
    padding: 5,
  },
  strengthContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: -8,
  },
  strengthBars: {
    flexDirection: 'row',
    flex: 1,
    gap: 4,
  },
  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  strengthText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 10,
  },
  matchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    marginTop: -8,
  },
  matchText: {
    fontSize: 13,
    marginLeft: 6,
    fontWeight: '500',
  },
  createButton: {
    backgroundColor: '#AEC16F',
    height: 56,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: "#AEC16F",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: 20,
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
    marginRight: 8,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e0e0e0',
  },
  dividerText: {
    marginHorizontal: 15,
    color: '#999',
    fontSize: 14,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0f7e8',
    height: 56,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#AEC16F',
  },
  backButtonText: {
    color: '#AEC16F',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 8,
  },
});

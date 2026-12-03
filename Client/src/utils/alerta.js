import { Alert, Platform } from 'react-native';

// En la versión web, Alert.alert de React Native no muestra nada
export function mostrarAlerta(titulo, detalle) {
  if (Platform.OS === 'web') {
    window.alert(detalle ? `${titulo}: ${detalle}` : titulo);
  } else {
    Alert.alert(titulo, detalle);
  }
}

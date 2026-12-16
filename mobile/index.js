import { registerRootComponent } from 'expo';
import React from 'react';
import { ActivityIndicator, SafeAreaView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

let reportGlobalError = null;
let pendingGlobalError = null;

class AppEntry extends React.Component {
  constructor(props) {
    super(props);
    this.state = { App: null, error: null };
  }

  componentDidMount() {
    reportGlobalError = (error) => this.setState({ error });
    if (pendingGlobalError) {
      this.setState({ error: pendingGlobalError });
      pendingGlobalError = null;
    }
    try {
      this.setState({ App: require('./App').default });
    } catch (error) {
      this.setState({ error });
    }
  }

  componentWillUnmount() {
    reportGlobalError = null;
  }

  render() {
    if (this.state.error) throw this.state.error;
    if (!this.state.App) {
      return (
        <SafeAreaView style={styles.errorContainer}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFF7F2" />
          <ActivityIndicator size="large" color="#FF693D" />
          <Text style={[styles.message, { marginTop: 16, marginBottom: 0 }]}>Starting BYTALK...</Text>
        </SafeAreaView>
      );
    }
    const App = this.state.App;
    return (
      <SafeAreaProvider>
        <App {...this.props} />
      </SafeAreaProvider>
    );
  }
}

// Global error handler to prevent native crash on Android release builds
if (typeof global !== 'undefined' && global.ErrorUtils) {
  const originalHandler = global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler((error, isFatal) => {
    console.error('[BYTALK GlobalError]', isFatal ? 'FATAL' : 'NON-FATAL', error?.message || error, error?.stack);
    if (!isFatal) {
      return;
    }
    try {
      if (originalHandler) originalHandler(error, false);
    } catch {}
  });
}

class RootErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: Boolean(latestFatalError), error: latestFatalError };
  }

  componentDidMount() {
    this._onFatal = (error) => {
      this.setState({ hasError: true, error });
    };
    fatalListeners.add(this._onFatal);
  }

  componentWillUnmount() {
    if (this._onFatal) fatalListeners.delete(this._onFatal);
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[BYTALK ErrorBoundary]', error, errorInfo);
  }

  handleRestart = () => {
    latestFatalError = null;
    if (!AppComponent) {
      try {
        AppComponent = require('./App').default;
      } catch (retryErr) {
        this.setState({ hasError: true, error: retryErr });
        return;
      }
    }
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError || !AppComponent) {
      return (
        <SafeAreaView style={styles.errorContainer}>
          <StatusBar barStyle="dark-content" backgroundColor="#FFF7F2" />
          <View style={styles.card}>
            <Text style={styles.emoji}>⚠️</Text>
            <Text style={styles.title}>Oops! Something went wrong</Text>
            <Text style={styles.message}>
              {this.state.error?.message || 'BYTALK encountered an unexpected startup error.'}
            </Text>
            <TouchableOpacity style={styles.button} onPress={this.handleRestart} activeOpacity={0.8}>
              <Text style={styles.buttonText}>Restart BYTALK</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }
    return <App {...this.props} />;
  }
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    backgroundColor: '#FFF7F2',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  emoji: {
    fontSize: 44,
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  message: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 18,
  },
  button: {
    backgroundColor: '#FF693D',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});

registerRootComponent(RootErrorBoundary);

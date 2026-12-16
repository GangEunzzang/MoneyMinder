Pod::Spec.new do |s|
  s.name           = 'PaymentCapture'
  s.version        = '1.0.0'
  s.summary        = 'MoneyMinder shortcut inbox'
  s.description    = 'Hands payment texts queued by the Shortcuts action to JS.'
  s.license        = 'MIT'
  s.author         = 'MoneyMinder'
  s.homepage       = 'https://github.com/GangEunzzang/MoneyMinder'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/GangEunzzang/MoneyMinder.git' }

  s.dependency 'ExpoModulesCore'

  s.static_framework = true
  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end

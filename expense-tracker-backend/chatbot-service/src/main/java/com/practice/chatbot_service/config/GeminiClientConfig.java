package com.practice.chatbot_service.config;

import com.google.genai.Client;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@Slf4j
public class GeminiClientConfig {

    @Bean
    Client geminiClient(@Value("${gemini.apiKey}") String key) {
        log.info("Creating Gemini Client, apiKey provided: {}", key);
        return Client.builder().apiKey(key).build();
    }
}

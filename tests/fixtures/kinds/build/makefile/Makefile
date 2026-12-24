CC := cc
CFLAGS := -O2 -Wall
BIN := bin/ferry

.PHONY: all build test clean

all: build ## Build the default binary

build: $(BIN) ## Compile sources
	@echo "Built $(BIN)"

$(BIN): src/main.c
	mkdir -p bin
	$(CC) $(CFLAGS) -o $(BIN) src/main.c

test: build ## Run smoke tests
	./$(BIN) --self-test

clean: ## Remove build outputs
	rm -rf bin

# Dockerfile for Digilent AD2 Remote Control Server
# This container runs a Flask server that controls Analog Discovery 2 via WaveForms SDK

FROM ubuntu:22.04

# Prevent interactive prompts during package installation
ENV DEBIAN_FRONTEND=noninteractive

# Install system dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    wget \
    libusb-1.0-0 \
    udev \
    && rm -rf /var/lib/apt/lists/*

# Download and PROPERLY install Adept Runtime (required for WaveForms SDK)
RUN wget -q "https://digilent.s3.us-west-2.amazonaws.com/Software/Adept2+Runtime/2.27.9/digilent.adept.runtime_2.27.9-amd64.deb" \
    && dpkg -i digilent.adept.runtime_2.27.9-amd64.deb || true \
    && apt-get update && apt-get -f install -y \
    && rm -rf digilent.adept.runtime_2.27.9-amd64.deb /var/lib/apt/lists/*

# Download and extract the WaveForms SDK library
RUN wget -q https://files.digilent.com/Software/Waveforms/3.24.4/digilent.waveforms_3.24.4_amd64.deb \
    && dpkg-deb -x digilent.waveforms_3.24.4_amd64.deb /tmp/waveforms \
    && cp -r /tmp/waveforms/usr/lib/x86_64-linux-gnu/* /usr/lib/x86_64-linux-gnu/ 2>/dev/null || true \
    && cp -r /tmp/waveforms/usr/lib/* /usr/lib/ 2>/dev/null || true \
    && cp -r /tmp/waveforms/usr/share/digilent /usr/share/ 2>/dev/null || true \
    && ldconfig \
    && rm -rf digilent.waveforms_3.24.4_amd64.deb /tmp/waveforms

# Install Python dependencies
RUN pip3 install --no-cache-dir flask flask-cors

# Create app directory
WORKDIR /app

# Copy server code
COPY server.py .

# Expose Flask port
EXPOSE 5005

# Set environment variables
ENV PYTHONUNBUFFERED=1
# Configure library path for WaveForms SDK and Adept Runtime
ENV LD_LIBRARY_PATH=/usr/lib64/digilent/adept:/usr/lib/x86_64-linux-gnu/digilent/adept:/usr/lib/x86_64-linux-gnu:/usr/lib:$LD_LIBRARY_PATH

# Add healthcheck
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python3 -c "import urllib.request; urllib.request.urlopen('http://localhost:5005/')" || exit 1

# Run the server
CMD ["python3", "server.py"]

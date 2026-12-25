# context คือโฟลเดอร์นี้
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props ./
COPY Onboarding.Api/Onboarding.Api.csproj Onboarding.Api/
RUN dotnet restore Onboarding.Api/Onboarding.Api.csproj
COPY contract/ contract/
COPY Onboarding.Api/ Onboarding.Api/
RUN dotnet publish Onboarding.Api/Onboarding.Api.csproj -c Release -o /app --no-restore

FROM build AS test
COPY Onboarding.Tests/ Onboarding.Tests/
RUN dotnet build Onboarding.Tests/Onboarding.Tests.csproj
ENTRYPOINT ["dotnet", "test", "Onboarding.Tests/Onboarding.Tests.csproj", "--no-build"]

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .
RUN mkdir -p /data/files && chown -R $APP_UID /data
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Onboarding.Api.dll"]
